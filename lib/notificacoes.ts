import { Resend } from "resend"
import { prisma } from "@/lib/prisma"
import { normalizarTexto } from "@/lib/estoque"

// E-mails automáticos de compra e estoque.
// Sem RESEND_API_KEY nada é enviado (o resto do fluxo continua normal).

const EMAIL_LOJA = "contato@jkfashionkids.com.br"
const EMAIL_FROM =
  process.env.RESEND_FROM_EMAIL?.trim() ||
  "JK Fashion Kids <contato@jkfashionkids.com.br>"

function clienteResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  return apiKey ? new Resend(apiKey) : null
}

function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    "https://www.jkfashionkids.com.br"
  ).replace(/\/+$/, "")
}

export function escaparHtml(valor: unknown): string {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

const formatarMoeda = (valor: unknown) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

function montarEndereco(cliente: any): string {
  if (!cliente) return "Não informado"
  const partes = [
    cliente.rua,
    cliente.numero ? `nº ${cliente.numero}` : null,
    cliente.complemento,
    cliente.bairro,
    cliente.cidade,
    cliente.estado,
    cliente.cep ? `CEP ${cliente.cep}` : null,
  ].filter((parte) => String(parte ?? "").trim())
  return partes.length > 0 ? partes.join(", ") : "Não informado"
}

type ResultadoEnvio = { sucesso: boolean; id: string | null; erro: string | null }
export type ResultadoEmailsPedido = { loja: ResultadoEnvio; cliente: ResultadoEnvio }

// E-mails de pedido pago (loja + cliente). A idempotencyKey do Resend
// garante que o mesmo pedido não manda e-mail duas vezes.
export async function enviarEmailsPedidoPago(
  pedido: any,
  transactionId: string | null = null
): Promise<ResultadoEmailsPedido> {
  const resultado: ResultadoEmailsPedido = {
    loja: { sucesso: false, id: null, erro: null },
    cliente: { sucesso: false, id: null, erro: null },
  }

  const resend = clienteResend()
  if (!resend) {
    const erro = "RESEND_API_KEY não configurada."
    resultado.loja.erro = erro
    resultado.cliente.erro = erro
    return resultado
  }

  const cliente = pedido?.cliente
  const idPedido = String(pedido?.id || "").trim()
  const idCurto = idPedido.slice(0, 8) || "------"
  const primeiroNome = cliente?.nome?.trim()?.split(/\s+/)?.[0] || "Cliente"
  const itens = Array.isArray(pedido?.itens) ? pedido.itens : []
  const total = Number(pedido?.total || 0)
  const metodoPagamento = String(pedido?.metodoPagamento || "Não informado").trim() || "Não informado"
  const endereco = escaparHtml(montarEndereco(cliente))

  const linhasItens =
    itens
      .map((item: any) => {
        const nome = escaparHtml(item?.produto?.nome || "Produto")
        const quantidade = Number(item?.quantidade || 1)
        const tamanho = item?.tamanho ? ` · Tamanho: <strong>${escaparHtml(item.tamanho)}</strong>` : ""
        const cor = item?.cor ? ` · Cor: <strong>${escaparHtml(item.cor)}</strong>` : ""
        const unitario = Number(item?.precoUnitario || 0)
        return `
          <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">
              <strong>${quantidade}x ${nome}</strong><br />
              <span style="font-size:12px;color:#64748b;">${tamanho}${cor}</span>
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;white-space:nowrap;">
              ${formatarMoeda(unitario)} / un.<br />
              <strong>${formatarMoeda(quantidade * unitario)}</strong>
            </td>
          </tr>`
      })
      .join("") || "<tr><td>Nenhum item encontrado.</td></tr>"

  const caixa = (conteudo: string) =>
    `<div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin-bottom:18px;">${conteudo}</div>`
  const pagina = (conteudo: string) => `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;background:#f8fafc;padding:24px;">
      <div style="max-width:700px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:24px;">
        ${conteudo}
      </div>
    </div>`

  try {
    const { data, error } = await resend.emails.send(
      {
        from: EMAIL_FROM,
        to: [EMAIL_LOJA],
        subject: `🔔 NOVO PEDIDO PAGO #${idCurto} - Separar Estoque`,
        html: pagina(`
          <h1 style="margin:0 0 8px;font-size:24px;">Novo pedido aprovado! 📦</h1>
          <p style="margin:0 0 18px;">O pedido <strong>#${escaparHtml(idCurto)}</strong> foi pago e o estoque já foi baixado no site e no Tiny.</p>
          ${caixa(`
            <h2 style="margin:0 0 10px;font-size:16px;">Cliente</h2>
            <p style="margin:6px 0;"><strong>Nome:</strong> ${escaparHtml(cliente?.nome || "Não informado")}</p>
            <p style="margin:6px 0;"><strong>E-mail:</strong> ${escaparHtml(cliente?.email || "Não informado")}</p>
            <p style="margin:6px 0;"><strong>Telefone:</strong> ${escaparHtml(cliente?.telefone || "Não informado")}</p>
            <p style="margin:6px 0;"><strong>Endereço:</strong> ${endereco}</p>`)}
          ${caixa(`
            <h2 style="margin:0 0 10px;font-size:16px;">Pagamento</h2>
            <p style="margin:6px 0;"><strong>Status:</strong> PAGO</p>
            <p style="margin:6px 0;"><strong>Forma:</strong> ${escaparHtml(metodoPagamento)}</p>
            <p style="margin:6px 0;"><strong>ID da transação:</strong> ${escaparHtml(transactionId || "Não informado")}</p>
            <p style="margin:6px 0;"><strong>Total:</strong> ${formatarMoeda(total)}</p>`)}
          <h2 style="margin:0 0 10px;font-size:16px;">Produtos</h2>
          <table style="width:100%;border-collapse:collapse;"><tbody>${linhasItens}</tbody></table>`),
      },
      { idempotencyKey: `pedido-email-loja-${idPedido}` }
    )
    if (error) resultado.loja.erro = error.message || "Erro retornado pelo Resend."
    else resultado.loja = { sucesso: true, id: data?.id || null, erro: null }
  } catch (error: any) {
    resultado.loja.erro = error?.message || "Erro ao enviar e-mail para a loja."
  }

  if (!cliente?.email || String(cliente.email).startsWith("convidado_")) {
    resultado.cliente.erro = "O pedido não possui um e-mail de cliente válido."
    return resultado
  }

  try {
    const { data, error } = await resend.emails.send(
      {
        from: EMAIL_FROM,
        to: [cliente.email],
        subject: `Pagamento confirmado! Pedido #${idCurto}`,
        html: pagina(`
          <h1 style="margin:0 0 8px;font-size:24px;">Olá, ${escaparHtml(primeiroNome)}! 🎉</h1>
          <p style="margin:0 0 18px;">Seu pagamento foi confirmado para o pedido <strong>#${escaparHtml(idCurto)}</strong>.</p>
          ${caixa(`
            <h2 style="margin:0 0 10px;font-size:16px;">Resumo da compra</h2>
            <table style="width:100%;border-collapse:collapse;"><tbody>${linhasItens}</tbody></table>`)}
          <p style="margin:6px 0;"><strong>Forma de pagamento:</strong> ${escaparHtml(metodoPagamento)}</p>
          <p style="margin:6px 0 16px;"><strong>Total:</strong> ${formatarMoeda(total)}</p>
          ${caixa(`<p style="margin:0 0 6px;"><strong>Endereço:</strong></p><p style="margin:0;color:#475569;line-height:1.6;">${endereco}</p>`)}
          <p style="margin:20px 0 0;color:#475569;">Já estamos preparando seu pedido. Obrigado por comprar com a <strong>JK Fashion Kids</strong>!</p>`),
      },
      { idempotencyKey: `pedido-email-cliente-${idPedido}` }
    )
    if (error) resultado.cliente.erro = error.message || "Erro retornado pelo Resend."
    else resultado.cliente = { sucesso: true, id: data?.id || null, erro: null }
  } catch (error: any) {
    resultado.cliente.erro = error?.message || "Erro ao enviar e-mail para o cliente."
  }

  return resultado
}

// E-mail de confirmação quando o cliente se cadastra no "Avise-me".
export async function enviarConfirmacaoAviseMe(email: string, produtoNome: string, tamanho: string, cor?: string | null) {
  const resend = clienteResend()
  if (!resend) return false
  const variacao = [tamanho && normalizarTexto(tamanho) !== "UNICO" ? `Tamanho ${tamanho}` : null, cor ? `Cor ${cor}` : null]
    .filter(Boolean)
    .join(" · ")
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to: [email],
    subject: `Aviso cadastrado: ${produtoNome}`,
    html: `
      <div style="font-family:sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;border:1px solid #eaeaea;border-radius:12px;">
        <h2 style="color:#ec4899;margin-top:0;">Pronto! Anotamos seu aviso 🔔</h2>
        <div style="background:#f8fafc;padding:15px;border-radius:8px;margin:15px 0;">
          <strong>${escaparHtml(produtoNome)}</strong><br/>${escaparHtml(variacao)}
        </div>
        <p>Assim que este item voltar ao estoque, enviamos um e-mail para você garantir o seu!</p>
      </div>`,
  })
  return !error
}

// Avisa automaticamente quem pediu "Avise-me" quando a variação volta ao
// estoque. Só marca como notificado o que foi enviado com sucesso.
export async function notificarVoltaAoEstoque(
  produtoId: string,
  voltaram: { tamanho: string | null; cor: string | null }[]
) {
  if (voltaram.length === 0) return 0
  const resend = clienteResend()
  if (!resend) return 0

  const [produto, avisos] = await Promise.all([
    prisma.produto.findUnique({ where: { id: produtoId }, select: { nome: true } }),
    prisma.avisoEstoque.findMany({ where: { produtoId, notificado: false } }),
  ])
  if (!produto || avisos.length === 0) return 0

  const combina = (aviso: { tamanho: string; cor: string | null }) =>
    voltaram.some(
      (v) =>
        (v.tamanho == null ||
          normalizarTexto(aviso.tamanho) === "UNICO" ||
          normalizarTexto(aviso.tamanho) === normalizarTexto(v.tamanho)) &&
        (!aviso.cor || v.cor == null || normalizarTexto(aviso.cor) === normalizarTexto(v.cor))
    )

  let enviados = 0
  for (const aviso of avisos.filter(combina)) {
    try {
      const variacao = [
        normalizarTexto(aviso.tamanho) !== "UNICO" ? `Tamanho ${aviso.tamanho}` : null,
        aviso.cor ? `Cor ${aviso.cor}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
      const { error } = await resend.emails.send(
        {
          from: EMAIL_FROM,
          to: [aviso.email],
          subject: `Chegou! ${produto.nome} voltou ao estoque`,
          html: `
            <div style="font-family:sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;border:1px solid #eaeaea;border-radius:12px;">
              <h2 style="color:#ec4899;margin-top:0;">Voltou ao estoque! 🎉</h2>
              <div style="background:#f8fafc;padding:15px;border-radius:8px;margin:15px 0;">
                <strong>${escaparHtml(produto.nome)}</strong><br/>${escaparHtml(variacao)}
              </div>
              <p>Corra para garantir o seu antes que acabe de novo:</p>
              <p><a href="${siteUrl()}/produtos/${encodeURIComponent(produtoId)}" style="display:inline-block;background:#111827;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">Ver produto</a></p>
            </div>`,
        },
        { idempotencyKey: `aviso-estoque-${aviso.id}-${aviso.updatedAt.getTime()}` }
      )
      if (error) continue
      await prisma.avisoEstoque.update({ where: { id: aviso.id }, data: { notificado: true } })
      enviados++
    } catch (error) {
      console.error("❌ Erro ao enviar aviso de volta ao estoque:", error)
    }
  }
  return enviados
}
