import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Tamanhos globais usados no cadastro de produtos (painel admin).
// Protegida pelo middleware (somente admin).

// GET: lista os tamanhos
export async function GET() {
  try {
    const tamanhos = await prisma.tamanho.findMany({ orderBy: { createdAt: "asc" } })
    return NextResponse.json(tamanhos)
  } catch (error: any) {
    console.error("Erro ao buscar tamanhos:", error)
    return NextResponse.json({ erro: "Erro ao buscar tamanhos." }, { status: 500 })
  }
}

// POST: cria um tamanho { nome }
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const nome = String(body?.nome || "").trim().toUpperCase()

    if (!nome) {
      return NextResponse.json({ erro: "O nome do tamanho é obrigatório." }, { status: 400 })
    }

    const existente = await prisma.tamanho.findFirst({
      where: { nome: { equals: nome, mode: "insensitive" } },
    })
    if (existente) {
      return NextResponse.json({ erro: "Este tamanho já existe.", ...existente }, { status: 409 })
    }

    const tamanho = await prisma.tamanho.create({ data: { nome } })
    return NextResponse.json(tamanho, { status: 201 })
  } catch (error: any) {
    console.error("Erro ao criar tamanho:", error)
    return NextResponse.json({ erro: "Erro ao criar tamanho." }, { status: 500 })
  }
}
