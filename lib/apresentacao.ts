// Ajustes de exibição dos produtos (não alteram nada no banco nem no Tiny)

const PALAVRAS_MINUSCULAS = new Set([
  "a", "as", "o", "os", "e", "de", "da", "das", "do", "dos", "com", "sem",
  "em", "na", "nas", "no", "nos", "para", "por", "ou", "um", "uma",
])

// Siglas e tamanhos que continuam em maiúsculo
const MANTER_MAIUSCULO = new Set(["PP", "P", "M", "G", "GG", "XG", "XGG", "EG", "EGG", "RN", "UV", "NYC", "USA", "II", "III"])

// "CAMISETA JUVENIL POLO  BÁSICA" → "Camiseta Juvenil Polo Básica".
// Nomes que já têm minúsculas são mantidos como estão.
export function formatarNomeProduto(nome: unknown): string {
  const texto = String(nome ?? "").replace(/\s+/g, " ").trim()
  if (!texto) return "Produto"
  if (texto !== texto.toUpperCase()) return texto

  return texto
    .toLowerCase()
    .split(" ")
    .map((palavra, i) => {
      const upper = palavra.toUpperCase()
      if (MANTER_MAIUSCULO.has(upper)) return upper
      if (i > 0 && PALAVRAS_MINUSCULAS.has(palavra)) return palavra
      return palavra
        .split("-")
        .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : p))
        .join("-")
    })
    .join(" ")
}

// Imagens "falsas" (placeholder) contam como produto sem foto
export function imagemValida(url: unknown): url is string {
  const u = String(url ?? "").trim()
  if (!u) return false
  return !/via\.placeholder\.com|placehold\.co|placeholder\.(svg|jpg|png)|\/placeholder/i.test(u)
}

export function formatarPreco(valor: unknown): string {
  return (Number(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export const PARCELAS_SEM_JUROS = 6
