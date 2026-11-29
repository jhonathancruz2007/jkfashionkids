// Regras de estoque e preço usadas pelo carrinho, checkout e pedidos.
// Um só lugar para não ter cada rota calculando de um jeito.

export function normalizarTexto(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toUpperCase()
}

function lerMapa(valor: unknown): Record<string, any> {
  if (!valor) return {}
  if (typeof valor === "string") {
    try {
      const obj = JSON.parse(valor)
      return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {}
    } catch {
      return {}
    }
  }
  return typeof valor === "object" && !Array.isArray(valor)
    ? (JSON.parse(JSON.stringify(valor)) as Record<string, any>)
    : {}
}

const acharChave = (obj: Record<string, any>, chave: string) =>
  Object.keys(obj).find((k) => normalizarTexto(k) === normalizarTexto(chave))

// Preço de venda: o promocional só vale quando é positivo e menor que o
// normal (mesma regra exibida na página do produto).
export function precoDeVenda(produto: {
  preco?: number | null
  precoPromocional?: number | null
}): number {
  const preco = Number(produto?.preco ?? 0) || 0
  const promo = Number(produto?.precoPromocional ?? 0) || 0
  return promo > 0 && promo < preco ? promo : preco
}

// Estoque disponível de uma combinação produto + tamanho + cor.
// Formatos aceitos:
//   estoquePorTamanho = { P: 2, M: 3 }
//   estoquePorCor = { Azul: 5 }  ou  { Azul: { P: 2, M: 3 } }
export function obterEstoqueDisponivel(
  produto: any,
  tamanhoSelecionado?: string | null,
  corSelecionada?: string | null
): number {
  if (!produto) return 0

  const porTamanho = lerMapa(produto.estoquePorTamanho)
  const porCor = lerMapa(produto.estoquePorCor)
  const tamanho = String(tamanhoSelecionado ?? "").trim()
  const cor = String(corSelecionada ?? "").trim()
  // "Único" é o tamanho usado no carrinho para produto sem tamanhos
  const tamanhoValido = tamanho && normalizarTexto(tamanho) !== "UNICO" ? tamanho : ""

  if (cor) {
    const chaveCor = acharChave(porCor, cor)
    if (chaveCor) {
      const estoqueDaCor = porCor[chaveCor]
      if (typeof estoqueDaCor === "number" || typeof estoqueDaCor === "string") {
        return Math.max(0, Number(estoqueDaCor) || 0)
      }
      if (estoqueDaCor && typeof estoqueDaCor === "object") {
        const chaveTam = tamanhoValido ? acharChave(estoqueDaCor, tamanhoValido) : undefined
        if (chaveTam) return Math.max(0, Number(estoqueDaCor[chaveTam]) || 0)
        if (tamanhoValido) return 0
      }
    }
  }

  if (tamanhoValido && Object.keys(porTamanho).length > 0) {
    const chaveTam = acharChave(porTamanho, tamanhoValido)
    return chaveTam ? Math.max(0, Number(porTamanho[chaveTam]) || 0) : 0
  }

  return Math.max(0, Number(produto.estoque || 0))
}

// Aplica uma variação de estoque (negativa = venda, positiva = devolução)
// nos campos do produto: estoque, estoquePorTamanho, estoquePorCor e no
// estoque de cada variação em tinyVariacoes. Devolve só os campos alterados.
export function calcularAjusteEstoque(
  produto: any,
  tamanhoItem: string | null | undefined,
  corItem: string | null | undefined,
  delta: number
): Record<string, unknown> {
  const tamanho = String(tamanhoItem ?? "").trim()
  const cor = String(corItem ?? "").trim()
  const tamanhoValido = tamanho && normalizarTexto(tamanho) !== "UNICO" ? tamanho : ""
  const somar = (v: unknown) => Math.max(0, (Number(v) || 0) + delta)

  const data: Record<string, unknown> = {
    estoque: somar(produto.estoque),
  }

  const porTamanho = lerMapa(produto.estoquePorTamanho)
  if (tamanhoValido) {
    const chave = acharChave(porTamanho, tamanhoValido)
    if (chave) {
      porTamanho[chave] = somar(porTamanho[chave])
      data.estoquePorTamanho = porTamanho
    }
  }

  const porCor = lerMapa(produto.estoquePorCor)
  if (cor) {
    const chaveCor = acharChave(porCor, cor)
    if (chaveCor) {
      const atual = porCor[chaveCor]
      if (atual && typeof atual === "object") {
        const chaveTam = tamanhoValido ? acharChave(atual, tamanhoValido) : undefined
        if (chaveTam) {
          atual[chaveTam] = somar(atual[chaveTam])
          data.estoquePorCor = porCor
        }
      } else {
        porCor[chaveCor] = somar(atual)
        data.estoquePorCor = porCor
      }
    }
  }

  const variacao = encontrarVariacaoTiny(produto, tamanho, cor)
  if (variacao && Array.isArray(produto.tinyVariacoes)) {
    data.tinyVariacoes = produto.tinyVariacoes.map((v: any) =>
      String(v?.id) === String(variacao.id) ? { ...v, estoque: somar(v.estoque) } : v
    )
  }

  return data
}

export type VariacaoTiny = {
  id?: string | number | null
  sku?: string | null
  tamanho?: string | null
  cor?: string | null
  estoque?: number | null
}

export function variacoesTiny(produto: any): VariacaoTiny[] {
  const raw = produto?.tinyVariacoes
  const lista = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw) : []
  return (lista as VariacaoTiny[]).filter((v) => v && v.id != null && String(v.id).trim() !== "")
}

// Variação do Tiny que corresponde ao tamanho/cor do item.
export function encontrarVariacaoTiny(
  produto: any,
  tamanho: string | null | undefined,
  cor: string | null | undefined
): VariacaoTiny | null {
  const variacoes = variacoesTiny(produto)
  if (variacoes.length === 0) return null

  const tam = normalizarTexto(tamanho)
  const c = normalizarTexto(cor)
  const tamValido = tam && tam !== "UNICO" ? tam : ""

  const igual = (v: VariacaoTiny) =>
    (!tamValido || normalizarTexto(v.tamanho) === tamValido) &&
    (!c || normalizarTexto(v.cor) === c)

  // Só aceita quando a combinação informada identifica a variação
  const candidatas = variacoes.filter(igual)
  if (candidatas.length === 1) return candidatas[0]
  if (candidatas.length > 1 && !c) {
    return candidatas.find((v) => !normalizarTexto(v.cor)) ?? null
  }
  return null
}

// ID do Tiny onde a movimentação de estoque deve ser lançada:
// a variação (quando o produto tem variações) ou o próprio produto.
// O id do produto no site é o mesmo id do Tiny.
export function idTinyDoItem(
  produto: any,
  tamanho: string | null | undefined,
  cor: string | null | undefined
): string | null {
  if (variacoesTiny(produto).length > 0) {
    const variacao = encontrarVariacaoTiny(produto, tamanho, cor)
    return variacao?.id != null ? String(variacao.id) : null
  }
  return produto?.id ? String(produto.id) : null
}
