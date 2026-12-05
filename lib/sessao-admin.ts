import { prisma } from "@/lib/prisma"
import { lerTokenAdmin, versaoDaSenha } from "@/lib/jwt"

// Admin da sessão atual, conferindo no banco que:
// - a conta ainda existe e ainda é ADMIN
// - a senha não mudou desde o login (versão "sv" do token)
// Retorna null se qualquer coisa não bater.
export async function adminDaSessao(token: string | undefined) {
  const payload = await lerTokenAdmin(token)
  if (!payload?.sub) return null

  const admin = await prisma.cliente.findUnique({
    where: { id: String(payload.sub) },
    select: { id: true, nome: true, email: true, senha: true, role: true },
  })
  if (!admin || String(admin.role).toUpperCase() !== "ADMIN") return null
  if (!payload.sv || payload.sv !== (await versaoDaSenha(admin.senha || ""))) return null

  return admin
}

// ------------------------------------------------------------------
// Endereço secreto do painel (camuflagem)
// O painel é servido em /<ADMIN_PATH>/... ; /admin/... dá "não encontrado".
// ------------------------------------------------------------------
export function caminhoSecretoAdmin(): string {
  const bruto = (process.env.ADMIN_PATH || "").trim().replace(/^\/+|\/+$/g, "")
  // aceita só letras, números e hífen; sem valor válido, o painel segue em /admin
  return /^[a-z0-9-]{8,}$/i.test(bruto) ? `/${bruto}` : "/admin"
}
