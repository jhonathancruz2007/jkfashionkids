import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { StatusPedido } from "@prisma/client";
import { obterEstoqueDisponivel, precoDeVenda } from "@/lib/estoque";
import { sincronizarEstoqueProduto } from "@/lib/tiny";
import { GET as calcularFrete } from "@/app/api/calcular-frete/route";
import { ipDaRequisicao, limiteCheckout, tempoAmigavel, verificarLimite } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ItemRecebido = {
  produtoId?: string;
  quantidade?: number;
  tamanho?: string | null;
  cor?: string | null;
};

function baseUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.SITE ||
    "https://www.jkfashionkids.com.br"
  ).replace(/\/+$/, "");
}

// Frete recalculado no servidor com a mesma regra de /api/calcular-frete.
// O valor enviado pelo navegador é ignorado.
async function freteDoServidor(cep: string): Promise<number | null> {
  const cepLimpo = String(cep || "").replace(/\D/g, "");
  if (cepLimpo.length !== 8) return null;
  const resposta = await calcularFrete(
    new Request(`${baseUrl()}/api/calcular-frete?cep=${cepLimpo}`)
  );
  if (!resposta.ok) return null;
  const data = await resposta.json().catch(() => null);
  return typeof data?.valorFrete === "number" ? data.valorFrete : null;
}

export async function POST(req: Request) {
  try {
    // Limite: 10 pedidos por minuto por IP (evita spam de pedidos/links de pagamento)
    const limite = await verificarLimite(limiteCheckout, `ip:${ipDaRequisicao(req)}`);
    if (!limite.permitido) {
      return NextResponse.json(
        { error: `Muitas tentativas seguidas. Tente de novo em ${tempoAmigavel(limite.tenteEmSegundos)}.` },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
    }

    const { customer, entrega } = body;
    const itensRecebidos: ItemRecebido[] = Array.isArray(body.items) ? body.items : [];

    if (itensRecebidos.length === 0) {
      return NextResponse.json({ error: "Nenhum produto foi informado no pedido." }, { status: 400 });
    }

    // Junta linhas repetidas (mesmo produto + tamanho + cor)
    const itensAgrupados = new Map<string, Required<ItemRecebido>>();
    for (const item of itensRecebidos) {
      const produtoId = String(item?.produtoId || "").trim();
      const quantidade = Math.floor(Number(item?.quantidade) || 0);
      if (!produtoId || quantidade <= 0) {
        return NextResponse.json({ error: "Item do pedido inválido." }, { status: 400 });
      }
      const tamanho = String(item.tamanho || "").trim() || "Único";
      const cor = String(item.cor || "").trim() || null;
      const chave = `${produtoId}|${tamanho}|${cor ?? ""}`;
      const atual = itensAgrupados.get(chave);
      itensAgrupados.set(chave, {
        produtoId,
        tamanho,
        cor: cor as string,
        quantidade: (atual?.quantidade ?? 0) + quantidade,
      });
    }
    const itens = [...itensAgrupados.values()];
    const produtoIds = [...new Set(itens.map((i) => i.produtoId))];

    // =========================================================
    // A. ESTOQUE ATUALIZADO DO TINY + VALIDAÇÃO
    // =========================================================
    // Atualiza o banco com o Tiny antes de validar (se o Tiny estiver fora,
    // valida com o que já está no banco).
    await Promise.all(
      produtoIds.map((id) => sincronizarEstoqueProduto(id).catch(() => null))
    );

    const produtos = await prisma.produto.findMany({ where: { id: { in: produtoIds } } });
    const produtoPorId = new Map(produtos.map((p) => [p.id, p]));

    const indisponiveis: string[] = [];
    for (const item of itens) {
      const produto = produtoPorId.get(item.produtoId);
      if (!produto || produto.ativo === false) {
        indisponiveis.push("Um produto do carrinho não está mais à venda.");
        continue;
      }
      const disponivel = obterEstoqueDisponivel(produto, item.tamanho, item.cor);
      if (item.quantidade > disponivel) {
        const variacao = [item.tamanho !== "Único" ? item.tamanho : null, item.cor]
          .filter(Boolean)
          .join(" / ");
        indisponiveis.push(
          disponivel === 0
            ? `${produto.nome}${variacao ? ` (${variacao})` : ""} esgotou.`
            : `${produto.nome}${variacao ? ` (${variacao})` : ""}: restam só ${disponivel} unidade(s).`
        );
      }
    }

    if (indisponiveis.length > 0) {
      return NextResponse.json(
        { error: `Estoque mudou: ${indisponiveis.join(" ")} Ajuste o carrinho e tente de novo.`, indisponiveis },
        { status: 409 }
      );
    }

    // =========================================================
    // B. PREÇOS E FRETE CALCULADOS NO SERVIDOR
    // =========================================================
    const itensComPreco = itens.map((item) => {
      const produto = produtoPorId.get(item.produtoId)!;
      return { ...item, produto, precoUnitario: precoDeVenda(produto) };
    });

    const ehEntrega = entrega?.tipo === "entrega";
    let taxaEntrega = 0;
    if (ehEntrega) {
      const frete = await freteDoServidor(entrega?.endereco?.cep);
      if (frete === null) {
        return NextResponse.json({ error: "Não foi possível calcular o frete para este CEP." }, { status: 400 });
      }
      taxaEntrega = frete;
    }

    const subtotal = itensComPreco.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0);
    const totalPedido = Math.round((subtotal + taxaEntrega) * 100) / 100;

    // =========================================================
    // C. CLIENTE
    // =========================================================
    const emailCliente =
      String(customer?.email || "").trim().toLowerCase() || `convidado_${Date.now()}@loja.com`;

    const cliente = await prisma.cliente.upsert({
      where: { email: emailCliente },
      update: {
        nome: customer?.nome || undefined,
        telefone: customer?.telefone || undefined,
      },
      create: {
        nome: customer?.nome || "Cliente Sem Nome",
        email: emailCliente,
        senha: "",
        telefone: customer?.telefone || null,
      },
    });

    // =========================================================
    // D. PEDIDO PENDENTE (não segura estoque; só baixa quando pagar)
    // =========================================================
    const pedido = await prisma.pedido.create({
      data: {
        id: `PEDIDO_${Date.now()}_${randomUUID().slice(0, 8)}`,
        clienteId: cliente.id,
        total: totalPedido,
        status: StatusPedido.PENDENTE,
        metodoPagamento: "INFINITEPAY",
        itens: {
          create: itensComPreco.map((i) => ({
            produtoId: i.produtoId,
            quantidade: i.quantidade,
            precoUnitario: i.precoUnitario,
            tamanho: i.tamanho,
            cor: i.cor,
          })),
        },
      },
    });

    // =========================================================
    // E. LINK DE PAGAMENTO NA INFINITEPAY
    // =========================================================
    const itemsInfinitePay = itensComPreco.map((i) => ({
      quantity: i.quantidade,
      price: Math.round(i.precoUnitario * 100),
      description: [
        i.produto.nome,
        i.tamanho && i.tamanho !== "Único" ? `Tam: ${i.tamanho}` : null,
        i.cor ? `Cor: ${i.cor}` : null,
      ]
        .filter(Boolean)
        .join(" - "),
    }));

    if (ehEntrega && taxaEntrega > 0) {
      itemsInfinitePay.push({
        quantity: 1,
        price: Math.round(taxaEntrega * 100),
        description: "Taxa de Entrega / Frete",
      });
    }

    const rawPhone = String(customer?.telefone || "").replace(/\D/g, "");
    const telefone =
      rawPhone.length >= 10 ? (rawPhone.startsWith("55") ? `+${rawPhone}` : `+55${rawPhone}`) : "";

    const end = entrega?.endereco || {};
    const cep = String(end.cep || "").replace(/\D/g, "");
    const endereco =
      ehEntrega && cep.length === 8
        ? {
            cep,
            street: String(end.rua || ""),
            number: String(end.numero || "SN"),
            neighborhood: String(end.bairro || ""),
            city: String(end.cidade || ""),
            state: String(end.estado || "").toUpperCase(),
            complement: String(end.complemento || ""),
          }
        : undefined;

    const payload = {
      handle: process.env.INFINITEPAY_HANDLE,
      order_nsu: pedido.id,
      items: itemsInfinitePay,
      redirect_url: `${baseUrl()}/pedido/sucesso?orderId=${encodeURIComponent(pedido.id)}`,
      // A InfinitePay avisa o servidor quando o pagamento é aprovado, mesmo
      // que o cliente feche o navegador antes de voltar ao site
      webhook_url: `${baseUrl()}/api/webhooks/infinitepay`,
      customer: {
        name: customer?.nome || "Cliente",
        email: emailCliente,
        phone_number: telefone,
        address: endereco,
      },
      address: endereco,
    };

    const response = await fetch("https://api.checkout.infinitepay.io/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const rawResponse = await response.text();
    let data: any = {};
    try {
      data = rawResponse ? JSON.parse(rawResponse) : {};
    } catch {
      data = null;
    }

    const checkoutUrl = data?.url || data?.checkout_url;
    if (!response.ok || !checkoutUrl) {
      console.error("Erro retornado pela InfinitePay:", {
        status: response.status,
        data: data ?? rawResponse.slice(0, 500),
        order_nsu: payload.order_nsu,
      });
      // Sem link não há como pagar: remove o pedido para não ficar lixo
      await prisma.pedido.delete({ where: { id: pedido.id } }).catch(() => undefined);
      return NextResponse.json(
        { error: data?.message || data?.error || "Erro ao gerar link de pagamento." },
        { status: response.ok ? 502 : response.status }
      );
    }

    return NextResponse.json({ checkoutUrl, orderId: pedido.id, total: totalPedido });
  } catch (error: any) {
    console.error("Erro no checkout:", error);
    return NextResponse.json({ error: error?.message || "Falha ao criar o pedido." }, { status: 500 });
  }
}
