import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

// Limites de tentativas (proteção contra adivinhação de senha e spam).
// Usa o Upstash Redis do .env. Se o Redis estiver fora do ar, a requisição
// passa (o site não para de vender), e o problema fica registrado no log.

let redis: Redis | null = null
function obterRedis() {
  if (!redis) redis = Redis.fromEnv()
  return redis
}

function criarLimite(prefixo: string, tentativas: number, janela: `${number} ${"s" | "m" | "h"}`) {
  let limite: Ratelimit | null = null
  return () => {
    if (!limite) {
      limite = new Ratelimit({
        redis: obterRedis(),
        limiter: Ratelimit.slidingWindow(tentativas, janela),
        prefix: `jkfashion:limite:${prefixo}`,
      })
    }
    return limite
  }
}

// Login do admin: 5 tentativas a cada 15 minutos (por IP e por e-mail)
export const limiteLoginAdmin = criarLimite("admin-login", 5, "15 m")
// Login e cadastro de cliente: 10 por minuto por IP
export const limiteLoginCliente = criarLimite("cliente-login", 10, "1 m")
// Checkout (criação de pedido/link de pagamento): 10 por minuto por IP
export const limiteCheckout = criarLimite("checkout", 10, "1 m")

// Mantidos por compatibilidade com o nome antigo
export const authRateLimit = { limit: (chave: string) => limiteLoginCliente().limit(chave) }
export const checkoutRateLimit = { limit: (chave: string) => limiteCheckout().limit(chave) }

// IP de quem fez a requisição (atrás da Vercel/proxy vem no x-forwarded-for)
export function ipDaRequisicao(request: Request): string {
  const encaminhado = request.headers.get("x-forwarded-for")
  if (encaminhado) return encaminhado.split(",")[0].trim()
  return request.headers.get("x-real-ip")?.trim() || "ip-desconhecido"
}

export type ResultadoLimite = { permitido: boolean; tenteEmSegundos: number }

// Confere uma ou mais chaves (ex.: IP e e-mail). Bloqueia se qualquer uma estourar.
export async function verificarLimite(
  limite: () => Ratelimit,
  ...chaves: string[]
): Promise<ResultadoLimite> {
  try {
    const resultados = await Promise.all(chaves.filter(Boolean).map((c) => limite().limit(c)))
    const bloqueado = resultados.find((r) => !r.success)
    if (!bloqueado) return { permitido: true, tenteEmSegundos: 0 }
    return {
      permitido: false,
      tenteEmSegundos: Math.max(1, Math.ceil((bloqueado.reset - Date.now()) / 1000)),
    }
  } catch (error) {
    console.error("⚠️ Limite de tentativas indisponível (Redis):", error)
    return { permitido: true, tenteEmSegundos: 0 }
  }
}

// Texto amigável: "2 minutos", "40 segundos"
export function tempoAmigavel(segundos: number): string {
  if (segundos >= 60) {
    const min = Math.ceil(segundos / 60)
    return `${min} minuto${min > 1 ? "s" : ""}`
  }
  return `${segundos} segundo${segundos > 1 ? "s" : ""}`
}
