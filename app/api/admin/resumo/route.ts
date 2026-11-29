import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getStoredToken } from "@/lib/olist-v3"
import { listarMovimentosPendentes } from "@/lib/tiny"

export const dynamic = "force-dynamic"

// Resumo para a Visão Geral do painel (protegida pelo proxy: só admin).
// Junta o que não vem nas listas de produtos/pedidos/clientes.
export async function GET() {
  try {
    const [avisos, itensErroTiny, filaTiny, tokenTiny] = await Promise.all([
      prisma.avisoEstoque.groupBy({
        by: ["produtoId"],
        where: { notificado: false },
        _count: { _all: true },
        orderBy: { _count: { produtoId: "desc" } },
        take: 5,
      }),
      prisma.itemPedido.count({ where: { tinyEstoqueErro: { not: null } } }),
      listarMovimentosPendentes().catch(() => []),
      getStoredToken().catch(() => null),
    ])

    const totalAvisos = await prisma.avisoEstoque.count({ where: { notificado: false } })
    const nomes = await prisma.produto.findMany({
      where: { id: { in: avisos.map((a) => a.produtoId) } },
      select: { id: true, nome: true },
    })
    const nomePorId = new Map(nomes.map((p) => [p.id, p.nome]))

    return NextResponse.json({
      avisosPendentes: totalAvisos,
      maisPedidosNoAviseMe: avisos.map((a) => ({
        produtoId: a.produtoId,
        nome: nomePorId.get(a.produtoId) || "Produto",
        pedidos: a._count._all,
      })),
      tiny: {
        conectado: Boolean(tokenTiny?.accessToken && tokenTiny?.refreshToken),
        movimentosPendentes: filaTiny.length,
        itensComErro: itensErroTiny,
      },
      // Só informa SE está configurado; nunca devolve as chaves
      integracoes: {
        tinyEstoqueAoVivo: Boolean(tokenTiny?.accessToken && tokenTiny?.refreshToken),
        tinyBaixaDeEstoque: Boolean(process.env.TINY_API_TOKEN?.trim()),
        infinitePay: Boolean(process.env.INFINITEPAY_HANDLE?.trim()),
        emails: Boolean(process.env.RESEND_API_KEY?.trim()),
        redis: Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim()),
      },
      siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.jkfashionkids.com.br").replace(/\/+$/, ""),
    })
  } catch (error: any) {
    console.error("Erro no resumo do admin:", error)
    return NextResponse.json({ error: error?.message || "Erro ao montar o resumo." }, { status: 500 })
  }
}
