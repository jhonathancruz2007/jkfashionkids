import { SignJWT, jwtVerify, type JWTPayload } from "jose"

// Segredo dos tokens de login (cliente e admin).
// Sem JWT_SECRET o login falha de propósito: um segredo padrão escrito no
// código deixaria qualquer pessoa forjar um token de admin.

export function segredoJwt(): string {
  const segredo = process.env.JWT_SECRET?.trim()
  if (!segredo || segredo.length < 32) {
    throw new Error("JWT_SECRET não configurado (mínimo de 32 caracteres).")
  }
  return segredo
}

export function chaveJwt(): Uint8Array {
  return new TextEncoder().encode(segredoJwt())
}

// ------------------------------------------------------------------
// Token do ADMIN
// - "aud" próprio: um token de cliente nunca vale como admin
// - dura 8 horas
// - "sv" (versão da senha): ao trocar a senha, os tokens antigos caem
// ------------------------------------------------------------------

export const AUDIENCIA_ADMIN = "jk-admin"
export const DURACAO_ADMIN_SEGUNDOS = 60 * 60 * 8

// Resumo curto do hash da senha (não revela a senha nem o hash)
export async function versaoDaSenha(hashSenha: string): Promise<string> {
  const dados = new TextEncoder().encode(`${hashSenha}:${segredoJwt()}`)
  const resumo = await crypto.subtle.digest("SHA-256", dados)
  return Array.from(new Uint8Array(resumo).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

export async function assinarTokenAdmin(admin: { id: string; email: string; senha: string }) {
  return new SignJWT({ email: admin.email, role: "ADMIN", sv: await versaoDaSenha(admin.senha) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setAudience(AUDIENCIA_ADMIN)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_ADMIN_SEGUNDOS}s`)
    .sign(chaveJwt())
}

export type PayloadAdmin = JWTPayload & { email?: string; role?: string; sv?: string }

// Confere assinatura, validade e público do token. NÃO confere a versão da
// senha (isso precisa do banco: ver adminDaSessao em lib/sessao-admin.ts).
export async function lerTokenAdmin(token: string | undefined): Promise<PayloadAdmin | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, chaveJwt(), { audience: AUDIENCIA_ADMIN })
    return payload.role === "ADMIN" && payload.sub ? (payload as PayloadAdmin) : null
  } catch {
    return null
  }
}

// Opções do cookie do admin: só HTTPS em produção e invisível para JavaScript.
// SameSite=lax: não vai em formulários/requisições de outros sites (protege
// contra CSRF), mas vai quando se chega ao painel por um link (ex.: a volta
// da autorização do Tiny). Com "strict" o painel perdia o login nessa volta.
export function opcoesCookieAdmin(maxAge = DURACAO_ADMIN_SEGUNDOS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  }
}
