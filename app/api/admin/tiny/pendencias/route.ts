import { NextResponse } from "next/server";
import { listarMovimentosPendentes, reprocessarMovimentosPendentes } from "@/lib/tiny";

export const dynamic = "force-dynamic";

// Movimentações de estoque que não conseguiram ser lançadas no Tiny
// (ex.: Tiny fora do ar). Elas são tentadas de novo sozinhas a cada nova
// venda/devolução; esta rota permite ver e reprocessar na hora.

// GET - lista as pendentes
export async function GET() {
  const pendentes = await listarMovimentosPendentes();
  return NextResponse.json({ total: pendentes.length, pendentes });
}

// POST - tenta lançar todas de novo
export async function POST() {
  const resultado = await reprocessarMovimentosPendentes();
  if (resultado.restantes === -1) {
    return NextResponse.json({ error: "Já existe um reprocessamento em andamento." }, { status: 409 });
  }
  return NextResponse.json(resultado);
}
