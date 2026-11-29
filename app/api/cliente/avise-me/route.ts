import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enviarConfirmacaoAviseMe } from "@/lib/notificacoes";

// Cadastra o "Avise-me quando chegar".
// O aviso de volta ao estoque é enviado sozinho quando o estoque da
// variação volta a ser maior que zero no Tiny (lib/tiny.ts →
// sincronizarEstoqueProduto → notificarVoltaAoEstoque).
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const produtoId = String(body?.produtoId || "").trim();
    const tamanho = String(body?.tamanho || "").trim().toUpperCase() || "ÚNICO";
    const cor = String(body?.cor || "").trim() || null;
    const email = String(body?.email || "").trim().toLowerCase();
    const telefone = String(body?.telefone || "").trim() || null;

    if (!produtoId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { erro: "Informe um e-mail válido para receber o aviso de estoque." },
        { status: 400 }
      );
    }

    const produto = await prisma.produto.findUnique({
      where: { id: produtoId },
      select: { nome: true },
    });

    if (!produto) {
      return NextResponse.json({ erro: "Produto não encontrado." }, { status: 404 });
    }

    await prisma.avisoEstoque.upsert({
      where: { produtoId_tamanho_email: { produtoId, tamanho, email } },
      update: { telefone, cor, notificado: false },
      create: { produtoId, tamanho, cor, email, telefone, notificado: false },
    });

    const emailEnviado = await enviarConfirmacaoAviseMe(email, produto.nome, tamanho, cor).catch(
      () => false
    );

    return NextResponse.json(
      {
        sucesso: true,
        mensagem: emailEnviado
          ? "Inscrição realizada e e-mail de confirmação enviado!"
          : "Inscrição realizada! Avisaremos quando o produto voltar.",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erro na API /api/cliente/avise-me:", error);
    return NextResponse.json({ erro: "Erro interno no servidor ao cadastrar aviso." }, { status: 500 });
  }
}
