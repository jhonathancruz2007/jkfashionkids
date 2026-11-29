import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Status atual do pedido (somente leitura).
// Pedido PENDENTE não segura estoque, então não há nada a "estornar"
// quando ele expira: o estoque só sai quando o pagamento é confirmado.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "ID do pedido não fornecido" }, { status: 400 });
  }

  try {
    const pedido = await prisma.pedido.findUnique({
      where: { id: String(id) },
      select: { status: true },
    });

    if (!pedido) {
      return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ status: pedido.status });
  } catch (error: any) {
    console.error("Erro ao consultar status do pedido:", error);
    return NextResponse.json({ error: error?.message || "Erro ao consultar status" }, { status: 500 });
  }
}
