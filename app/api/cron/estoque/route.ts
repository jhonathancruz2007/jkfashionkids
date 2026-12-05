import { NextResponse } from "next/server"
import { autorizado, executarRotinaEstoque } from "@/lib/rotina-estoque"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

// Chamada a cada 10 min pelo Upstash QStash (com Authorization: Bearer CRON_SECRET)
export async function GET(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 })
  }
  const resultado = await executarRotinaEstoque()
  return NextResponse.json(resultado)
}
