import {
  getOlistV3,
  OlistOAuthError,
  redisCommand,
  redisDelete,
  redisGetJson,
  redisSetJson,
} from '@/lib/olist-v3'
import { prisma } from '@/lib/prisma'
import { variacoesTiny } from '@/lib/estoque'
import { notificarVoltaAoEstoque } from '@/lib/notificacoes'

// =============================================================
// Tiny = fonte da verdade do estoque.
// O banco do site guarda uma cópia (estoque, estoquePorTamanho,
// estoquePorCor, tinyVariacoes[].estoque) que é:
//   - atualizada com o Tiny ao abrir a página do produto, no checkout
//     e quando o Tiny avisa pelo webhook de estoque;
//   - ajustada na hora quando uma venda é paga ou devolvida, e a mesma
//     movimentação é lançada no Tiny.
// =============================================================

type TinyProdutoResumo = { id: number; sku?: string }
type TinyEstoque = { saldo?: number; reservado?: number; disponivel?: number }

// Estoque de um produto do Tiny pelo SKU (consulta avulsa).
// Retorna o disponível (saldo - reservado) ou null se não encontrar.
async function consultarEstoqueTiny(sku: string) {
  try {
    // Na API V3 o filtro por SKU é "codigo" ("pesquisa" é ignorado e
    // devolveria a lista inteira de produtos)
    const busca = await getOlistV3<{ itens?: TinyProdutoResumo[] }>(
      `/produtos?codigo=${encodeURIComponent(sku)}`
    )

    // Só aceita o item com SKU exato, para nunca devolver estoque de outro produto
    const produto = (busca?.itens ?? []).find((i) => i.sku === sku)
    if (!produto?.id) return null

    const estoque = await getOlistV3<TinyEstoque>(`/estoque/${produto.id}`)
    return estoque?.disponivel ?? estoque?.saldo ?? 0
  } catch (error) {
    if (error instanceof OlistOAuthError) {
      console.warn('⚠️ Tiny V3 não conectado:', error.message)
    } else {
      console.error('❌ Erro ao consultar estoque no Tiny:', error)
    }
    return null
  }
}

// -------------------------------------------------------------
// Estoque ao vivo de um produto
// -------------------------------------------------------------

export type EstoqueAoVivo = {
  estoque: number
  // false = produto sem variações no Tiny: só "estoque" vale,
  // os mapas por tamanho/cor não devem substituir os do banco
  temVariacoes: boolean
  // estoque ao vivo de cada variação, pelo id no Tiny
  porVariacao: Record<string, number>
  estoquePorTamanho: Record<string, number>
  estoquePorCor: Record<string, Record<string, number> | number>
  atualizadoEm: number
}

const CACHE_SEGUNDOS = 60
// Depois de uma falha (ex.: 429, limite de 30 req/min do Tiny), espera
// esse tempo antes de tentar o Tiny de novo para o mesmo produto
const ESPERA_APOS_FALHA_SEGUNDOS = 30

const chaveCache = (id: string) => `jkfashion:tiny:estoque:${id}`
const chaveFalha = (id: string) => `jkfashion:tiny:estoque-falha:${id}`

type TinyProdutoDetalhe = {
  estoque?: { quantidade?: number }
  variacoes?: { id: number | string; estoque?: { quantidade?: number } }[]
}

const qtdValida = (q: unknown) => Math.max(0, Number(q ?? 0) || 0)

// Faz 1 chamada só: GET /produtos/{id}, que traz a quantidade de todas as
// variações. Tamanho e cor de cada variação vêm de produto.tinyVariacoes
// (mesmos nomes usados no banco). O id do produto no site = id no Tiny.
// Cache de 60s no Redis (ignorado com semCache). Retorna null se o Tiny
// falhar, para quem chamou manter o estoque do banco.
async function consultarEstoqueProdutoTiny(
  produto: { id: string; tinyVariacoes?: unknown },
  opcoes: { semCache?: boolean } = {}
): Promise<EstoqueAoVivo | null> {
  try {
    if (!opcoes.semCache) {
      const emCache = await redisGetJson<EstoqueAoVivo>(chaveCache(produto.id))
      if (emCache?.porVariacao) return emCache
      if (await redisGetJson<number>(chaveFalha(produto.id))) return null
    }

    const variacoes = variacoesTiny(produto)

    let detalhe: TinyProdutoDetalhe
    try {
      detalhe = await getOlistV3<TinyProdutoDetalhe>(
        `/produtos/${encodeURIComponent(produto.id)}`
      )
    } catch (error) {
      await redisSetJson(chaveFalha(produto.id), 1, ESPERA_APOS_FALHA_SEGUNDOS).catch(
        () => undefined
      )
      throw error
    }

    const qtdNoTiny = new Map<string, number>()
    for (const v of detalhe?.variacoes ?? []) {
      qtdNoTiny.set(String(v.id), qtdValida(v.estoque?.quantidade))
    }

    const resultado: EstoqueAoVivo = {
      estoque: 0,
      temVariacoes: variacoes.length > 0,
      porVariacao: {},
      estoquePorTamanho: {},
      estoquePorCor: {},
      atualizadoEm: Date.now(),
    }

    if (variacoes.length === 0) {
      resultado.estoque = qtdValida(detalhe?.estoque?.quantidade)
    } else {
      variacoes.forEach((v) => {
        // Variação que não veio do Tiny mantém o número salvo no banco
        const qtd = qtdNoTiny.get(String(v.id)) ?? qtdValida(v.estoque)
        const tam = v.tamanho ? String(v.tamanho).trim().toUpperCase() : ''
        const cor = v.cor ? String(v.cor).trim() : ''

        resultado.estoque += qtd
        resultado.porVariacao[String(v.id)] = qtd
        if (tam) {
          resultado.estoquePorTamanho[tam] = (resultado.estoquePorTamanho[tam] ?? 0) + qtd
        }
        if (cor) {
          if (tam) {
            const linha = resultado.estoquePorCor[cor]
            const porTam = linha && typeof linha === 'object' ? linha : {}
            porTam[tam] = (porTam[tam] ?? 0) + qtd
            resultado.estoquePorCor[cor] = porTam
          } else {
            const atual = resultado.estoquePorCor[cor]
            resultado.estoquePorCor[cor] = (typeof atual === 'number' ? atual : 0) + qtd
          }
        }
      })
    }

    await redisSetJson(chaveCache(produto.id), resultado, CACHE_SEGUNDOS).catch(() => undefined)
    return resultado
  } catch (error) {
    if (error instanceof OlistOAuthError) {
      console.warn('⚠️ Tiny V3 não conectado:', error.message)
    } else {
      console.error('❌ Erro ao consultar estoque do produto no Tiny:', error)
    }
    return null
  }
}

// Apaga o cache do estoque ao vivo (depois de uma venda ou devolução,
// para a próxima consulta já ler o número novo do Tiny)
export async function invalidarCacheEstoque(produtoIds: string[]) {
  await Promise.all(
    [...new Set(produtoIds)].map((id) => redisDelete(chaveCache(id)).catch(() => undefined))
  )
}

// Compara ignorando a ordem das chaves
function mesmoJson(a: unknown, b: unknown): boolean {
  const ordenar = (v: unknown): unknown =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v as object)
            .sort()
            .map((k) => [k, ordenar((v as Record<string, unknown>)[k])])
        )
      : v
  return JSON.stringify(ordenar(a ?? {})) === JSON.stringify(ordenar(b ?? {}))
}

export type ResultadoSincronizacao = {
  aoVivo: boolean
  estoque?: EstoqueAoVivo
  // variações (ou o produto) que estavam zeradas e voltaram a ter estoque
  voltaramAoEstoque: { tamanho: string | null; cor: string | null }[]
}

// Busca o estoque do produto no Tiny e grava no banco o que mudou.
// Usado pela página do produto, pelo checkout e pelo webhook do Tiny.
async function sincronizarEstoqueProduto(
  produtoId: string,
  opcoes: { semCache?: boolean } = {}
): Promise<ResultadoSincronizacao> {
  const produto = await prisma.produto.findUnique({
    where: { id: produtoId },
    select: {
      id: true,
      estoque: true,
      estoquePorTamanho: true,
      estoquePorCor: true,
      tinyVariacoes: true,
    },
  })

  if (!produto) return { aoVivo: false, voltaramAoEstoque: [] }

  const vivo = await consultarEstoqueProdutoTiny(produto, opcoes)
  if (!vivo) return { aoVivo: false, voltaramAoEstoque: [] }

  const data: Record<string, unknown> = {}
  const voltaramAoEstoque: ResultadoSincronizacao['voltaramAoEstoque'] = []

  if (produto.estoque !== vivo.estoque) data.estoque = vivo.estoque

  if (vivo.temVariacoes) {
    if (!mesmoJson(produto.estoquePorTamanho, vivo.estoquePorTamanho)) {
      data.estoquePorTamanho = vivo.estoquePorTamanho
    }
    if (!mesmoJson(produto.estoquePorCor, vivo.estoquePorCor)) {
      data.estoquePorCor = vivo.estoquePorCor
    }

    // Mantém o estoque de cada variação em tinyVariacoes igual ao do Tiny
    if (Array.isArray(produto.tinyVariacoes)) {
      let mudou = false
      const variacoes = produto.tinyVariacoes.map((v: any) => {
        const qtd = v?.id != null ? vivo.porVariacao?.[String(v.id)] : undefined
        if (qtd === undefined || v.estoque === qtd) return v
        mudou = true
        if (!(Number(v.estoque) > 0) && qtd > 0) {
          voltaramAoEstoque.push({ tamanho: v.tamanho ?? null, cor: v.cor ?? null })
        }
        return { ...v, estoque: qtd }
      })
      if (mudou) data.tinyVariacoes = variacoes
    }
  } else if (!(produto.estoque > 0) && vivo.estoque > 0) {
    voltaramAoEstoque.push({ tamanho: null, cor: null })
  }

  if (Object.keys(data).length > 0) {
    await prisma.produto.update({ where: { id: produto.id }, data })
    console.log(
      `[Estoque Tiny] Produto ${produto.id} atualizado no banco:`,
      Object.keys(data).join(', ')
    )
  }

  // Avise-me automático para o que voltou ao estoque
  if (voltaramAoEstoque.length > 0) {
    await notificarVoltaAoEstoque(produto.id, voltaramAoEstoque).catch((e) =>
      console.error('❌ Erro ao notificar Avise-me:', e)
    )
  }

  return { aoVivo: true, estoque: vivo, voltaramAoEstoque }
}

// -------------------------------------------------------------
// Movimentação de estoque no Tiny (API v2, token TINY_API_TOKEN)
// -------------------------------------------------------------

const TINY_V2 = 'https://api.tiny.com.br/api2'

export type MovimentoTiny = {
  idTiny: string
  tipo: 'S' | 'E' // S = saída (venda), E = entrada (devolução)
  quantidade: number
  observacoes: string
  pedidoId: string
  produtoId: string
  itemId?: string
}

// Registra no item do pedido se o lançamento no Tiny deu certo
// (colunas ItemPedido.tinyEstoqueLancadoEm / tinyEstoqueErro)
async function registrarNoItem(mov: MovimentoTiny, erro: string | null) {
  if (!mov.itemId) return
  await prisma.itemPedido
    .updateMany({
      where: { id: mov.itemId },
      data: erro
        ? { tinyEstoqueErro: `${mov.tipo === 'S' ? 'Saída' : 'Entrada'}: ${erro}`.slice(0, 500) }
        : {
            tinyEstoqueErro: null,
            tinyEstoqueLancadoEm: mov.tipo === 'S' ? new Date() : null,
          },
    })
    .catch((e) => console.error('Erro ao registrar lançamento do Tiny no item:', e))
}

async function lancarMovimentoTiny(mov: MovimentoTiny) {
  const token = process.env.TINY_API_TOKEN?.trim()
  if (!token) throw new Error('TINY_API_TOKEN não configurado.')

  const quantidade = Number(mov.quantidade)
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    throw new Error('Quantidade inválida para movimentar estoque no Tiny.')
  }

  const response = await fetch(`${TINY_V2}/produto.atualizar.estoque.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      token,
      formato: 'json',
      estoque: JSON.stringify({
        estoque: {
          idProduto: mov.idTiny,
          tipo: mov.tipo,
          quantidade: String(quantidade),
          observacoes: mov.observacoes,
        },
      }),
    }).toString(),
    cache: 'no-store',
  })

  const text = await response.text()
  let data: any = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`Resposta inválida do Tiny ao movimentar estoque. HTTP ${response.status}`)
  }

  const retorno = data?.retorno
  // "registros" pode vir como lista ou como objeto único
  const registros: any[] = Array.isArray(retorno?.registros)
    ? retorno.registros
    : retorno?.registros
      ? [retorno.registros]
      : []
  const erros = [
    ...(retorno?.erros ?? []),
    ...registros.flatMap((r: any) => r?.registro?.erros ?? []),
  ]
    .map((e: any) => e?.erro)
    .filter(Boolean)
    .join(' | ')

  const registroOk = registros.every((r: any) => !r?.registro?.status || r.registro.status === 'OK')

  if (!response.ok || retorno?.status !== 'OK' || !registroOk) {
    throw new Error(erros || `Tiny recusou a movimentação de estoque (HTTP ${response.status}).`)
  }

  return data
}

// Movimentações que falharam ficam numa fila no Redis e são tentadas de
// novo automaticamente a cada nova venda/devolução (e pelo admin).
const FILA_PENDENTES = 'jkfashion:tiny:movimentos-pendentes'

export async function listarMovimentosPendentes(): Promise<(MovimentoTiny & { erro?: string; tentativas?: number })[]> {
  const itens = await redisCommand<string[]>(['LRANGE', FILA_PENDENTES, 0, -1]).catch(() => [])
  return (itens ?? []).map((t) => {
    try {
      return JSON.parse(t)
    } catch {
      return null
    }
  }).filter(Boolean)
}

async function guardarPendente(mov: MovimentoTiny & { tentativas?: number }, erro: string) {
  await redisCommand([
    'RPUSH',
    FILA_PENDENTES,
    JSON.stringify({ ...mov, erro, tentativas: (mov.tentativas ?? 0) + 1, em: Date.now() }),
  ]).catch((e) => console.error('❌ Não foi possível guardar movimento pendente do Tiny:', e))
}

export type ResultadoMovimento = { idTiny: string; sucesso: boolean; mensagem: string }

// Lança as movimentações no Tiny. As que falharem vão para a fila.
export async function movimentarEstoqueTiny(movs: MovimentoTiny[]): Promise<ResultadoMovimento[]> {
  const resultados: ResultadoMovimento[] = []
  for (const mov of movs) {
    try {
      await lancarMovimentoTiny(mov)
      await registrarNoItem(mov, null)
      resultados.push({
        idTiny: mov.idTiny,
        sucesso: true,
        mensagem: `${mov.tipo === 'S' ? 'Saída' : 'Entrada'} de ${mov.quantidade} lançada no Tiny.`,
      })
    } catch (error: any) {
      const mensagem = error?.message || 'Erro desconhecido ao movimentar estoque no Tiny.'
      console.error(`❌ [Tiny] Falha ao lançar ${mov.tipo} do item ${mov.idTiny}:`, mensagem)
      await guardarPendente(mov, mensagem)
      await registrarNoItem(mov, `${mensagem} (na fila para nova tentativa)`)
      resultados.push({ idTiny: mov.idTiny, sucesso: false, mensagem: `${mensagem} (vai ser tentado de novo)` })
    }
  }
  await invalidarCacheEstoque(movs.map((m) => m.produtoId))
  return resultados
}

// Tenta de novo as movimentações pendentes. Usa uma trava no Redis para
// duas execuções simultâneas não lançarem a mesma movimentação duas vezes.
export async function reprocessarMovimentosPendentes(): Promise<{ processados: number; restantes: number }> {
  const trava = await redisCommand(['SET', `${FILA_PENDENTES}:trava`, '1', 'EX', 120, 'NX']).catch(() => null)
  if (trava !== 'OK') return { processados: 0, restantes: -1 }

  try {
    const pendentes = await listarMovimentosPendentes()
    if (pendentes.length === 0) return { processados: 0, restantes: 0 }

    await redisCommand(['DEL', FILA_PENDENTES])
    let processados = 0
    for (const mov of pendentes) {
      try {
        await lancarMovimentoTiny(mov)
        await registrarNoItem(mov, null)
        processados++
      } catch (error: any) {
        const mensagem = error?.message || 'Erro desconhecido'
        await guardarPendente(mov, mensagem)
        await registrarNoItem(mov, `${mensagem} (na fila para nova tentativa)`)
      }
    }
    await invalidarCacheEstoque(pendentes.map((m) => m.produtoId))
    return { processados, restantes: pendentes.length - processados }
  } finally {
    await redisCommand(['DEL', `${FILA_PENDENTES}:trava`]).catch(() => undefined)
  }
}

export { consultarEstoqueTiny, consultarEstoqueProdutoTiny, sincronizarEstoqueProduto }
