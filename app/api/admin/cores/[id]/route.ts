import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// DELETE: exclui uma cor por ID ou por nome
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await params
    const idOuNome = decodeURIComponent(id || "")
    if (!idOuNome) {
      return NextResponse.json({ erro: "ID ou nome da cor é obrigatório." }, { status: 400 })
    }

    const cor = await prisma.cor.findFirst({
      where: {
        OR: [{ id: idOuNome }, { nome: { equals: idOuNome, mode: "insensitive" } }],
      },
    })
    if (!cor) {
      return NextResponse.json({ erro: "Cor não encontrada." }, { status: 404 })
    }

    await prisma.cor.delete({ where: { id: cor.id } })
    return NextResponse.json({ mensagem: "Cor excluída com sucesso." })
  } catch (error: any) {
    console.error("Erro ao excluir cor:", error)
    return NextResponse.json({ erro: "Erro ao excluir cor." }, { status: 500 })
  }
}
