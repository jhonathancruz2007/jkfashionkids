import { StatusPedido } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { calcularAjusteEstoque, idTinyDoItem, normalizarTexto } from "@/lib/estoque"
import {
  movimentarEstoqueTiny,
  reprocessarMovimentosPendentes,
  type MovimentoTiny,
  type ResultadoMovimento,
} from "@/lib/tiny"
import { enviarEmailsPedidoPago, type ResultadoEmailsPedido } from "@/lib/notificacoes"

// =============================================================
// Ciclo de vida do pedido e do estoque
//
//   PENDENTE ──pagamento──► PAGO ──► ENVIADO ──► ENTREGUE
//       │                    │
//       └──── CANCELADO ◄────┘
//
// O estoque sai quando o pedido ENTRA em PAGO/ENVIADO/ENTREGUE e volta
// quando SAI desses status (cancelado ou de volta a pendente).
// Pedido PENDENTE não segura estoque.
// Toda troca de status passa por alterarStatusPedido(), que usa o status
// atual como trava: se duas chamadas chegarem juntas (webhook + página de
// sucesso, por exemplo), só uma baixa o estoque.
// =============================================================

const STATUS_COM_ESTOQUE_RETIRADO: StatusPedido[] = [
  StatusPedido.PAGO,
  StatusPedido.ENVIADO,
  StatusPedido.ENTREGUE,
]

export const estoqueRetirado = (status: StatusPedido) =>
  STATUS_COM_ESTOQUE_RETIRADO.includes(status)

export function lerStatus(valor: unknown): StatusPedido | null {
  const s = String(valor ?? "").trim().toUpperCase()
  return (Object.values(StatusPedido) as string[]).includes(s) ? (s as StatusPedido) : null
}

export type ItemMovimentado = {
  itemId: string
  produtoId: string
  produtoNome: string
  quantidade: number
  estoqueAntes: number
  estoqueDepois: number
  tamanho: string | null
  cor: string | null
}

export type ResultadoAlteracao = {
  mudou: boolean
  statusAnterior: StatusPedido | null
  status: StatusPedido | null
  movimentoEstoque: "baixa" | "devolucao" | null
  itens: ItemMovimentado[]
  tiny: ResultadoMovimento[]
  emails: ResultadoEmailsPedido | null
  motivo?: string
}

const incluirPedido = {
  cliente: true,
  itens: { include: { produto: true } },
} as const

export async function alterarStatusPedido(
  pedidoId: string,
  novoStatus: StatusPedido,
  opcoes: { origem: string; transactionId?: string | null } = { origem: "sistema" }
): Promise<ResultadoAlteracao> {
  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    select: { id: true, status: true },
  })

  const vazio = (motivo: string): ResultadoAlteracao => ({
    mudou: false,
    statusAnterior: pedido?.status ?? null,
    status: pedido?.status ?? null,
    movimentoEstoque: null,
    itens: [],
    tiny: [],
    emails: null,
    motivo,
  })

  if (!pedido) return vazio("Pedido não encontrado.")
  if (pedido.status === novoStatus) return vazio(`Pedido já estava ${novoStatus}.`)

  const movimento: ResultadoAlteracao["movimentoEstoque"] =
    !estoqueRetirado(pedido.status) && estoqueRetirado(novoStatus)
      ? "baixa"
      : estoqueRetirado(pedido.status) && !estoqueRetirado(novoStatus)
        ? "devolucao"
        : null

  const itens: ItemMovimentado[] = []
  const movimentosTiny: MovimentoTiny[] = []
  const semIdTiny: ResultadoMovimento[] = []

  const trocou = await prisma.$transaction(async (tx) => {
    // Trava: só troca se o status ainda for o que lemos
    const { count } = await tx.pedido.updateMany({
      where: { id: pedidoId, status: pedido.status },
      data: { status: novoStatus },
    })
    if (count === 0) return false
    if (!movimento) return true

    const itensPedido = await tx.itemPedido.findMany({ where: { pedidoId } })
    const sinal = movimento === "baixa" ? -1 : 1

    for (const item of itensPedido) {
      const quantidade = Math.max(0, Number(item.quantidade || 0))
      if (quantidade <= 0) continue

      // Lido de novo a cada item: dois itens do mesmo produto somam certo
      const produto = await tx.produto.findUnique({ where: { id: item.produtoId } })
      if (!produto) {
        throw new Error(`Produto ${item.produtoId} do pedido ${pedidoId} não existe mais.`)
      }

      const data = calcularAjusteEstoque(produto, item.tamanho, item.cor, sinal * quantidade)
      await tx.produto.update({ where: { id: produto.id }, data })

      itens.push({
        itemId: item.id,
        produtoId: produto.id,
        produtoNome: produto.nome,
        quantidade,
        estoqueAntes: produto.estoque,
        estoqueDepois: Number(data.estoque),
        tamanho: item.tamanho,
        cor: item.cor,
      })

      const idTiny = idTinyDoItem(produto, item.tamanho, item.cor)
      if (idTiny) {
        movimentosTiny.push({
          idTiny,
          tipo: movimento === "baixa" ? "S" : "E",
          quantidade,
          pedidoId,
          produtoId: produto.id,
          itemId: item.id,
          observacoes:
            `${movimento === "baixa" ? "Venda" : "Devolução"} do pedido ${pedidoId} (site)` +
            ` - ${produto.nome}${item.tamanho ? ` - ${item.tamanho}` : ""}${item.cor ? ` - ${item.cor}` : ""}`,
        })
      } else {
        const mensagem =
          `"${produto.nome}" (${[item.tamanho, item.cor].filter(Boolean).join(" / ") || "sem variação"})` +
          " não tem variação correspondente no Tiny. Ajuste o estoque dele no Tiny manualmente."
        semIdTiny.push({ idTiny: "", sucesso: false, mensagem })
        await tx.itemPedido.update({
          where: { id: item.id },
          data: { tinyEstoqueErro: `${movimento === "baixa" ? "Saída" : "Entrada"}: ${mensagem}`.slice(0, 500) },
        })
      }
    }
    return true
  })

  if (!trocou) return vazio("Outra operação alterou este pedido ao mesmo tempo.")

  console.log(
    `[Pedido ${pedidoId}] ${pedido.status} → ${novoStatus} (${opcoes.origem})` +
      (movimento ? ` | ${movimento} de estoque em ${itens.length} item(ns)` : "")
  )

  // Tiny: tenta antes o que ficou pendente de vezes anteriores
  let tiny: ResultadoMovimento[] = [...semIdTiny]
  if (movimentosTiny.length > 0) {
    await reprocessarMovimentosPendentes().catch(() => undefined)
    tiny = [...(await movimentarEstoqueTiny(movimentosTiny)), ...semIdTiny]
  }

  let emails: ResultadoEmailsPedido | null = null
  if (movimento === "baixa" && novoStatus === StatusPedido.PAGO) {
    const completo = await prisma.pedido.findUnique({ where: { id: pedidoId }, include: incluirPedido })
    if (completo) {
      await limparItensCompradosDoCarrinho(completo).catch((e) =>
        console.error("Erro ao limpar carrinho após pagamento:", e)
      )
      emails = await enviarEmailsPedidoPago(completo, opcoes.transactionId ?? null)
    }
  }

  return {
    mudou: true,
    statusAnterior: pedido.status,
    status: novoStatus,
    movimentoEstoque: movimento,
    itens,
    tiny,
    emails,
  }
}

// Tira do carrinho do cliente os itens que ele acabou de comprar
// (funciona mesmo quando ele fecha o navegador antes de voltar ao site).
async function limparItensCompradosDoCarrinho(pedido: any) {
  const carrinho = await prisma.carrinho.findUnique({
    where: { clienteId: pedido.clienteId },
    include: { itens: true },
  })
  if (!carrinho || carrinho.itens.length === 0) return

  const comprados = new Set(
    pedido.itens.map(
      (i: any) => `${i.produtoId}|${normalizarTexto(i.tamanho || "Único")}|${normalizarTexto(i.cor)}`
    )
  )
  const remover = carrinho.itens
    .filter((i) => comprados.has(`${i.produtoId}|${normalizarTexto(i.tamanho || "Único")}|${normalizarTexto(i.cor)}`))
    .map((i) => i.id)

  if (remover.length > 0) {
    await prisma.itemCarrinho.deleteMany({ where: { id: { in: remover } } })
  }
}

// -------------------------------------------------------------
// InfinitePay
// -------------------------------------------------------------

const INFINITEPAY_CHECK_URL = "https://api.checkout.infinitepay.io/payment_check"

// Pergunta à InfinitePay se a transação foi paga. Nunca confiamos só no
// que vem do navegador ou do corpo do webhook.
export async function verificarPagamentoInfinitePay(args: {
  orderNsu: string
  transactionNsu: string | null
  slug: string | null
}) {
  const handle = process.env.INFINITEPAY_HANDLE?.trim()
  if (!handle) throw new Error("INFINITEPAY_HANDLE não configurado.")
  if (!args.transactionNsu) throw new Error("transaction_nsu não informado pela InfinitePay.")
  if (!args.slug) throw new Error("slug não informado pela InfinitePay.")

  const response = await fetch(INFINITEPAY_CHECK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      handle,
      order_nsu: args.orderNsu,
      transaction_nsu: args.transactionNsu,
      slug: args.slug,
    }),
    cache: "no-store",
  })

  const text = await response.text()
  let data: any = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`Resposta inválida da InfinitePay ao verificar o pagamento. HTTP ${response.status}`)
  }

  if (!response.ok) {
    throw new Error(data?.message || data?.error || `InfinitePay retornou HTTP ${response.status}.`)
  }
  if (data?.success !== true || data?.paid !== true) {
    throw new Error("A InfinitePay não confirmou o pagamento desta transação.")
  }
  return data
}

export class ErroPagamento extends Error {
  status: number
  constructor(mensagem: string, status = 400) {
    super(mensagem)
    this.status = status
  }
}

// Confirma um pagamento online (chamado pelo webhook da InfinitePay e pela
// página de sucesso). Pode ser chamado várias vezes: só a primeira baixa
// o estoque.
export async function confirmarPagamentoOnline(args: {
  orderId: string
  transactionNsu: string | null
  slug: string | null
  origem: "webhook" | "pagina-sucesso"
}) {
  const pedido = await prisma.pedido.findUnique({
    where: { id: args.orderId },
    select: { id: true, status: true, total: true },
  })
  if (!pedido) throw new ErroPagamento("Pedido não encontrado.", 404)

  if (estoqueRetirado(pedido.status)) {
    return { jaEstavaPago: true, pagamento: null, alteracao: null }
  }

  const pagamento = await verificarPagamentoInfinitePay({
    orderNsu: pedido.id,
    transactionNsu: args.transactionNsu,
    slug: args.slug,
  })

  // O valor pago tem que cobrir o total do pedido (em centavos)
  const valorPago = Number(pagamento?.amount ?? pagamento?.paid_amount)
  if (Number.isFinite(valorPago) && valorPago + 1 < Math.round(pedido.total * 100)) {
    console.error(
      `❌ [Pedido ${pedido.id}] Valor pago (${valorPago / 100}) menor que o total (${pedido.total}). Não foi confirmado.`
    )
    throw new ErroPagamento("O valor pago não corresponde ao total do pedido. Fale com a loja.", 409)
  }

  const alteracao = await alterarStatusPedido(pedido.id, StatusPedido.PAGO, {
    origem: args.origem,
    transactionId: args.transactionNsu,
  })

  return { jaEstavaPago: !alteracao.mudou, pagamento, alteracao }
}
