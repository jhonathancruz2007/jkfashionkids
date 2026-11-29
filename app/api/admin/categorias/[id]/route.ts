import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// DELETE: Excluir uma categoria por ID ou por Nome
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await params
    const idOrName = decodeURIComponent(resolvedParams.id)

    if (!idOrName) {
      return NextResponse.json(
        { erro: "ID ou nome da categoria é obrigatório." },
        { status: 400 }
      )
    }

    // A categoria é identificada pelo nome (chave primária no schema)
    const categoria = await prisma.categoria.findFirst({
      where: { nome: { equals: idOrName, mode: "insensitive" } },
    })

    if (!categoria) {
      return NextResponse.json(
        { erro: "Categoria não encontrada no banco de dados." },
        { status: 404 }
      )
    }

    // Os produtos dessa categoria ficam sem categoria (onDelete: SetNull)
    await prisma.categoria.delete({ where: { nome: categoria.nome } })

    return NextResponse.json({ mensagem: "Categoria excluída com sucesso." })
  } catch (error: any) {
    console.error("Erro ao excluir categoria:", error)
    return NextResponse.json(
      { erro: `Erro no banco de dados: ${error.message || error}` },
      { status: 500 }
    )
  }
}