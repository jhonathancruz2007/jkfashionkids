import { NextResponse } from "next/server"
import { executarRotinaEstoque, garantirAgendamento, statusRotina } from "@/lib/rotina-estoque"
import { getStoredToken } from "@/lib/olist-v3"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

// Status da atualização automática para o painel (protegida pelo proxy: só admin).
// Ao abrir o painel, também garante que o agendamento de 10 min existe.
export async function GET() {
  const [{ status, novosNaFila }, agendamento, token] = await Promise.all([
    statusRotina(),
    garantirAgendamento(),
    getStoredToken().catch(() => null),
  ])
  // conexão ATUAL com o Tiny (não a da última rodada)
  const tinyConectado = Boolean(token?.accessToken && token?.refreshToken)
  return NextResponse.json({ status, novosNaFila, agendamento, tinyConectado })
}

// Roda uma rodada agora (para conferir que está funcionando)
export async function POST() {
  return NextResponse.json(await executarRotinaEstoque())
}
