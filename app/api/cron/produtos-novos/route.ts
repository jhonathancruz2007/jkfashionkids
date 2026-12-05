import { NextResponse } from "next/server"
import { autorizado, buscarProdutosNovos, garantirAgendamento } from "@/lib/rotina-estoque"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

// Chamada 1x por dia pelo Vercel Cron (vercel.json), que envia
// Authorization: Bearer CRON_SECRET automaticamente.
// - coloca na fila os produtos novos do Tiny (cadastrados aos poucos pela rotina de 10 min)
// - garante que o agendamento de 10 min no QStash existe
export async function GET(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 })
  }
  const [novos, agendamento] = await Promise.all([buscarProdutosNovos(), garantirAgendamento()])
  return NextResponse.json({ novos, agendamento })
}
