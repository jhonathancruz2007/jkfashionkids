import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { jwtVerify } from 'jose'
import { prisma } from '@/lib/prisma'
import { chaveJwt } from '@/lib/jwt'

export const dynamic = 'force-dynamic'

// Pedidos do cliente logado.
// O token é CONFERIDO (assinatura e validade) antes de qualquer leitura.
// Antes ele era só decodificado, e qualquer um podia montar um token falso
// com o e-mail de outra pessoa e ver os pedidos dela.
export async function GET() {
  try {
    const token = (await cookies()).get('cliente_token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    let clienteId = ''
    try {
      const { payload } = await jwtVerify(token, chaveJwt())
      clienteId = String(payload.id || '')
    } catch {
      return NextResponse.json({ error: 'Sessão inválida. Entre novamente.' }, { status: 401 })
    }

    if (!clienteId) {
      return NextResponse.json({ error: 'Sessão inválida. Entre novamente.' }, { status: 401 })
    }

    const pedidos = await prisma.pedido.findMany({
      where: { clienteId },
      include: { itens: { include: { produto: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ sucesso: true, pedidos })
  } catch (error: any) {
    console.error('Erro ao buscar pedidos:', error)
    return NextResponse.json({ error: 'Erro ao buscar pedidos.' }, { status: 500 })
  }
}
