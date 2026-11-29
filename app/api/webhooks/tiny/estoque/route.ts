import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sincronizarEstoqueProduto } from "@/lib/tiny";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Webhook de estoque do Tiny: avisa que o estoque de um produto ou de uma
// variação mudou. O saldo do corpo não é usado direto (poderia ser de uma
// variação só, ou enviado por qualquer um): o site busca o produto inteiro
// no Tiny e grava o que mudou.
export async function POST(req: Request) {
  try {
    const bodyText = await req.text();
    if (!bodyText) {
      return NextResponse.json({ error: "Corpo vazio." }, { status: 400 });
    }

    // O Tiny pode enviar JSON ou form-urlencoded (campo "dados"/"estoque")
    let payload: any = {};
    try {
      payload = JSON.parse(bodyText);
    } catch {
      const params = new URLSearchParams(bodyText);
      const dadosStr = params.get("dados") || params.get("estoque");
      if (dadosStr) {
        try {
          payload = { dados: JSON.parse(dadosStr) };
        } catch {
          payload = {};
        }
      }
    }

    const dados = payload?.dados ?? payload;
    const ids = [dados?.idProduto, dados?.id, dados?.produto?.id, dados?.idProdutoPai]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
      .map(String);

    if (ids.length === 0) {
      return NextResponse.json({ error: "ID do produto não encontrado no payload." }, { status: 400 });
    }

    // O id pode ser do produto (= id no site) ou de uma variação
    let produto = await prisma.produto.findFirst({
      where: { id: { in: ids } },
      select: { id: true, nome: true },
    });

    if (!produto) {
      for (const id of ids) {
        produto = await prisma.produto.findFirst({
          where: { tinyVariacoes: { array_contains: [{ id }] } },
          select: { id: true, nome: true },
        });
        if (produto) break;
      }
    }

    if (!produto) {
      // Produto do Tiny que não está no site: nada a fazer
      return NextResponse.json({ success: true, ignorado: true, ids });
    }

    const resultado = await sincronizarEstoqueProduto(produto.id, { semCache: true });

    console.log(
      `[Webhook Tiny] ${produto.nome} (${produto.id}): ` +
        (resultado.aoVivo ? `estoque sincronizado (total ${resultado.estoque?.estoque})` : "Tiny indisponível, nada alterado")
    );

    return NextResponse.json({
      success: true,
      produtoId: produto.id,
      sincronizado: resultado.aoVivo,
      estoque: resultado.estoque?.estoque ?? null,
    });
  } catch (error: any) {
    console.error("[Webhook Tiny Error]:", error);
    return NextResponse.json(
      { error: "Erro interno ao processar webhook de estoque.", details: error.message },
      { status: 500 }
    );
  }
}
