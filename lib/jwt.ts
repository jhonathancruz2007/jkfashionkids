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
