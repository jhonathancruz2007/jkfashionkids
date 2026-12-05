import { prisma } from "@/lib/prisma"
import { redisCommand, redisGetJson, redisSetJson, getStoredToken } from "@/lib/olist-v3"
import { reprocessarMovimentosPendentes, sincronizarEstoqueProduto } from "@/lib/tiny"
import { POST as sincronizarTiny } from "@/app/api/admin/produtos/sincronizar-tiny/route"

// =============================================================
// Rotina automática de estoque (sem botões)
//
// A cada 10 min (Upstash QStash chama /api/cron/estoque):
//   1. reenvia ao Tiny as baixas/devoluções que tinham falhado
//   2. atualiza o estoque de um lote de produtos (os há mais tempo sem
//      atualizar), girando pelo catálogo inteiro
//   3. cadastra alguns produtos novos que estejam na fila
// 1x por dia (Vercel Cron chama /api/cron/produtos-novos):
//   - procura produtos novos no Tiny e coloca na fila
//   - garante que o agendamento do QStash existe
//
// Limite da API v3 do Tiny: 30 consultas/min. O lote fica bem abaixo
// disso para sobrar folga para o site (página do produto e checkout).
// =============================================================

const LOTE_ESTOQUE = 15
const LOTE_NOVOS = 4
const CHAVE_GIRO = "jkfashion:rotina:ultima-sync" // ZSET produtoId → quando foi atualizado
const CHAVE_NOVOS = "jkfashion:rotina:novos-pendentes" // LIST de entradas novas do Tiny
const CHAVE_STATUS = "jkfashion:rotina:status"
const CHAVE_TRAVA = "jkfashion:rotina:trava"
const CHAVE_BUSCA_PENDENTE = "jkfashion:rotina:buscar-novos" // busca diária que esbarrou no limite do Tiny

export type StatusRotina = {
  em: number
  duracaoMs: number
  produtosAtualizados: number
  produtosFalharam: number
  voltaramAoEstoque: number
  movimentosReenviados: number
  novosCadastrados: number
  novosNaFila: number
  totalProdutos: number
  tinyConectado: boolean
  ultimaBuscaNovos?: number
  erro?: string
}

// Só a rotina agendada (ou o admin) pode disparar: confere o segredo
export function autorizado(request: Request): boolean {
  const segredo = process.env.CRON_SECRET?.trim()
  if (!segredo || segredo.length < 16) return false
  return request.headers.get("authorization") === `Bearer ${segredo}`
}

async function comTrava<T>(segundos: number, fn: () => Promise<T>): Promise<T | null> {
  const ok = await redisCommand(["SET", CHAVE_TRAVA, String(Date.now()), "EX", segundos, "NX"]).catch(() => null)
  if (ok !== "OK") return null
  try {
    return await fn()
  } finally {
    await redisCommand(["DEL", CHAVE_TRAVA]).catch(() => undefined)
  }
}

// Os produtos que estão há mais tempo sem atualização (nunca atualizados primeiro)
async function proximoLote(tamanho: number): Promise<{ ids: string[]; total: number }> {
  const produtos = await prisma.produto.findMany({ where: { ativo: true }, select: { id: true } })
  const pares = (await redisCommand<string[]>(["ZRANGE", CHAVE_GIRO, 0, -1, "WITHSCORES"]).catch(() => [])) || []
  const quando = new Map<string, number>()
  for (let i = 0; i < pares.length; i += 2) quando.set(pares[i], Number(pares[i + 1]) || 0)
  const ids = produtos
    .map((p) => p.id)
    .sort((a, b) => (quando.get(a) ?? 0) - (quando.get(b) ?? 0))
    .slice(0, tamanho)
  return { ids, total: produtos.length }
}

async function chamarSincronizacao(body: Record<string, unknown>) {
  const resposta = await sincronizarTiny(
    new Request("http://interno/api/admin/produtos/sincronizar-tiny", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  )
  return resposta.json().catch(() => ({}))
}

// ---------- Rodada de 10 minutos ----------
export async function executarRotinaEstoque(): Promise<StatusRotina | { ocupado: true }> {
  const resultado = await comTrava(240, async () => {
    const inicio = Date.now()
    const anterior = await redisGetJson<StatusRotina>(CHAVE_STATUS)
    const status: StatusRotina = {
      em: inicio,
      duracaoMs: 0,
      produtosAtualizados: 0,
      produtosFalharam: 0,
      voltaramAoEstoque: 0,
      movimentosReenviados: 0,
      novosCadastrados: 0,
      novosNaFila: 0,
      totalProdutos: 0,
      tinyConectado: Boolean((await getStoredToken().catch(() => null))?.accessToken),
      ultimaBuscaNovos: anterior?.ultimaBuscaNovos,
    }

    // 1. Baixas/devoluções que falharam no Tiny
    const reenvio = await reprocessarMovimentosPendentes().catch(() => ({ processados: 0, restantes: 0 }))
    status.movimentosReenviados = Math.max(0, reenvio.processados)

    if (!status.tinyConectado) {
      status.erro = "Tiny desconectado: reconecte em Configurações para o estoque voltar a atualizar."
    } else if (await redisCommand<string | null>(["GET", CHAVE_BUSCA_PENDENTE]).catch(() => null)) {
      // 2a. A busca diária de produtos novos esbarrou no limite do Tiny: faz agora
      //     (no lugar do lote de estoque, para não estourar o limite de novo)
      const busca = await buscarProdutosNovos()
      if (busca.erro) status.erro = `Busca de produtos novos: ${busca.erro} (tenta de novo na próxima rodada)`
      status.totalProdutos = await prisma.produto.count({ where: { ativo: true } })
    } else {
      // 2. Estoque de um lote de produtos (girando pelo catálogo)
      const { ids, total } = await proximoLote(LOTE_ESTOQUE)
      status.totalProdutos = total
      for (const id of ids) {
        const r = await sincronizarEstoqueProduto(id, { semCache: true }).catch(() => null)
        if (r?.aoVivo) {
          status.produtosAtualizados++
          status.voltaramAoEstoque += r.voltaramAoEstoque.length
          await redisCommand(["ZADD", CHAVE_GIRO, Date.now(), id]).catch(() => undefined)
        } else {
          status.produtosFalharam++
          // marca como visto para não travar o giro num produto com problema
          await redisCommand(["ZADD", CHAVE_GIRO, Date.now() - 30 * 60_000, id]).catch(() => undefined)
          if (status.produtosFalharam >= 3) break // provável limite do Tiny: tenta na próxima rodada
        }
      }

      // 3. Produtos novos na fila (poucos por vez)
      if (status.produtosFalharam < 3) {
        const novos: unknown[] = []
        for (let i = 0; i < LOTE_NOVOS; i++) {
          const item = await redisCommand<string | null>(["LPOP", CHAVE_NOVOS]).catch(() => null)
          if (!item) break
          try {
            novos.push(JSON.parse(item))
          } catch {}
        }
        if (novos.length > 0) {
          const r = await chamarSincronizacao({ mode: "stock-batch", entries: novos })
          status.novosCadastrados = Number(r?.criados) || 0
          // os que falharam (ex.: limite do Tiny) voltam para a fila
          for (const falhou of Array.isArray(r?.failedEntries) ? r.failedEntries : []) {
            await redisCommand(["RPUSH", CHAVE_NOVOS, JSON.stringify(falhou)]).catch(() => undefined)
          }
        }
      }
    }

    status.novosNaFila = Number(await redisCommand<number>(["LLEN", CHAVE_NOVOS]).catch(() => 0)) || 0
    status.duracaoMs = Date.now() - inicio
    await redisSetJson(CHAVE_STATUS, status).catch(() => undefined)
    console.log("[Rotina de estoque]", JSON.stringify(status))
    return status
  })
  return resultado ?? { ocupado: true }
}

// ---------- Busca diária de produtos novos ----------
export async function buscarProdutosNovos(): Promise<{ novos: number; erro?: string }> {
  const r = await chamarSincronizacao({ mode: "prepare-quick" })
  if (!r?.success) {
    // fica pendente: a próxima rodada de 10 min tenta de novo
    await redisCommand(["SET", CHAVE_BUSCA_PENDENTE, "1", "EX", 2 * 86400]).catch(() => undefined)
    return { novos: 0, erro: r?.error || "Não foi possível consultar o Tiny." }
  }
  await redisCommand(["DEL", CHAVE_BUSCA_PENDENTE]).catch(() => undefined)

  const novos = (Array.isArray(r.entries) ? r.entries : []).filter((e: any) => e?.isNew)
  const naFila = new Set(
    ((await redisCommand<string[]>(["LRANGE", CHAVE_NOVOS, 0, -1]).catch(() => [])) || []).map((t) => {
      try {
        return String(JSON.parse(t).tinyId)
      } catch {
        return ""
      }
    })
  )
  let adicionados = 0
  for (const entrada of novos) {
    if (naFila.has(String(entrada.tinyId))) continue
    await redisCommand(["RPUSH", CHAVE_NOVOS, JSON.stringify(entrada)]).catch(() => undefined)
    adicionados++
  }

  const status = (await redisGetJson<StatusRotina>(CHAVE_STATUS)) || ({} as StatusRotina)
  await redisSetJson(CHAVE_STATUS, { ...status, ultimaBuscaNovos: Date.now() }).catch(() => undefined)
  return { novos: adicionados }
}

export async function statusRotina() {
  const [status, novosNaFila] = await Promise.all([
    redisGetJson<StatusRotina>(CHAVE_STATUS).catch(() => null),
    redisCommand<number>(["LLEN", CHAVE_NOVOS]).catch(() => 0),
  ])
  return { status, novosNaFila: Number(novosNaFila) || 0 }
}

// =============================================================
// Agendamento no Upstash QStash (criado sozinho, sem botão)
// =============================================================
const QSTASH = "https://qstash.upstash.io/v2"

function urlDoSite(): string | null {
  const url = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "")
  // QStash precisa de um endereço público (não funciona em localhost)
  if (!/^https:\/\//.test(url) || /localhost|127\.0\.0\.1/.test(url)) return null
  return url
}

export type StatusAgendamento =
  | { ativo: true; cron: string; destino: string }
  | { ativo: false; motivo: string }

export async function garantirAgendamento(): Promise<StatusAgendamento> {
  const token = process.env.QSTASH_TOKEN?.trim()
  const segredo = process.env.CRON_SECRET?.trim()
  const site = urlDoSite()
  if (!token) return { ativo: false, motivo: "Falta o QSTASH_TOKEN nas variáveis de ambiente." }
  if (!segredo) return { ativo: false, motivo: "Falta o CRON_SECRET nas variáveis de ambiente." }
  if (!site) return { ativo: false, motivo: "Só funciona com o site publicado (NEXT_PUBLIC_SITE_URL com https)." }

  const destino = `${site}/api/cron/estoque`
  const cron = "*/10 * * * *"
  try {
    const lista = await fetch(`${QSTASH}/schedules`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
    if (!lista.ok) return { ativo: false, motivo: `QStash recusou o token (HTTP ${lista.status}).` }
    const agendamentos: any[] = await lista.json()
    const existente = agendamentos.find((a) => a?.destination === destino)
    if (existente) return { ativo: true, cron: existente.cron, destino }

    const criar = await fetch(`${QSTASH}/schedules/${destino}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Upstash-Cron": cron,
        "Upstash-Method": "GET",
        "Upstash-Retries": "1",
        // repassado para o site como "Authorization: Bearer <CRON_SECRET>"
        "Upstash-Forward-Authorization": `Bearer ${segredo}`,
      },
    })
    if (!criar.ok) return { ativo: false, motivo: `Não foi possível criar o agendamento (HTTP ${criar.status}).` }
    console.log("[Rotina de estoque] Agendamento criado no QStash:", destino)
    return { ativo: true, cron, destino }
  } catch (error: any) {
    return { ativo: false, motivo: error?.message || "Erro ao falar com o QStash." }
  }
}
