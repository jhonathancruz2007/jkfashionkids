import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { assinarTokenAdmin, opcoesCookieAdmin } from "@/lib/jwt"
import { adminDaSessao } from "@/lib/sessao-admin"

export const dynamic = "force-dynamic"

// Conta do administrador logado (protegida pelo proxy: só admin).

async function adminLogado() {
  return adminDaSessao((await cookies()).get("admin_token")?.value)
}

async function senhaConfere(digitada: string, salva: string) {
  if (salva.startsWith("$2a$") || salva.startsWith("$2b$")) return bcrypt.compare(digitada, salva)
  return digitada === salva
}

// GET: nome e e-mail do admin logado
export async function GET() {
  const admin = await adminLogado()
  if (!admin) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 })
  return NextResponse.json({ nome: admin.nome, email: admin.email })
}

// PUT: { nome?, email?, senhaAtual, novaSenha? }
// Pede a senha atual para qualquer alteração.
export async function PUT(request: Request) {
  const admin = await adminLogado()
  if (!admin) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const nome = String(body?.nome ?? "").trim()
  const email = String(body?.email ?? "").trim().toLowerCase()
  const senhaAtual = String(body?.senhaAtual ?? "")
  const novaSenha = String(body?.novaSenha ?? "")

  if (!senhaAtual || !(await senhaConfere(senhaAtual, admin.senha || ""))) {
    return NextResponse.json({ error: "Senha atual incorreta." }, { status: 400 })
  }
  if (!nome) return NextResponse.json({ error: "Informe o nome." }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 })
  }
  if (novaSenha && novaSenha.length < 8) {
    return NextResponse.json({ error: "A nova senha precisa ter pelo menos 8 caracteres." }, { status: 400 })
  }
  if (email !== admin.email) {
    const emUso = await prisma.cliente.findUnique({ where: { email } })
    if (emUso) return NextResponse.json({ error: "Este e-mail já está em uso." }, { status: 409 })
  }

  const atualizado = await prisma.cliente.update({
    where: { id: admin.id },
    data: {
      nome,
      email,
      ...(novaSenha && { senha: await bcrypt.hash(novaSenha, 10) }),
    },
  })

  const resposta = NextResponse.json({ sucesso: true, nome, email, senhaAlterada: Boolean(novaSenha) })
  // Troca de senha derruba as outras sessões; esta recebe um login novo
  if (novaSenha || email !== admin.email) {
    resposta.cookies.set(
      "admin_token",
      await assinarTokenAdmin({ id: atualizado.id, email: atualizado.email, senha: atualizado.senha }),
      opcoesCookieAdmin()
    )
  }
  return resposta
}
