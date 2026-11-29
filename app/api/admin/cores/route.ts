import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Cores globais usadas no cadastro de produtos (painel admin).
// Protegida pelo middleware (somente admin).

// GET: lista as cores
export async function GET() {
  try {
    const cores = await prisma.cor.findMany({ orderBy: { nome: "asc" } })
    return NextResponse.json(cores)
  } catch (error: any) {
    console.error("Erro ao buscar cores:", error)
    return NextResponse.json({ erro: "Erro ao buscar cores." }, { status: 500 })
  }
}

// POST: cria uma cor { nome, hex? }
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const nome = String(body?.nome || "").trim().toUpperCase()
    const hex = String(body?.hex || "").trim() || null

    if (!nome) {
      return NextResponse.json({ erro: "O nome da cor é obrigatório." }, { status: 400 })
    }

    const existente = await prisma.cor.findFirst({
      where: { nome: { equals: nome, mode: "insensitive" } },
    })
    if (existente) {
      return NextResponse.json({ erro: "Esta cor já existe.", ...existente }, { status: 409 })
    }

    const cor = await prisma.cor.create({ data: { nome, hex } })
    return NextResponse.json(cor, { status: 201 })
  } catch (error: any) {
    console.error("Erro ao criar cor:", error)
    return NextResponse.json({ erro: "Erro ao criar cor." }, { status: 500 })
  }
}
