import { NextResponse } from 'next/server'
import { StatusPedido } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { alterarStatusPedido, estoqueRetirado, lerStatus } from '@/lib/pedidos'

type Contexto = { params: Promise<{ id: string }> | { id: string } }

// =========================================================
// PUT - Altera o status do pedido pelo admin.
// O estoque acompanha o status automaticamente (lib/pedidos.ts):
//   PENDENTE/CANCELADO → PAGO/ENVIADO/ENTREGUE : baixa no site e no Tiny
//   PAGO/ENVIADO/ENTREGUE → CANCELADO/PENDENTE : devolve no site e no Tiny
//   entre PAGO, ENVIADO e ENTREGUE             : só muda o status
// Ao virar PAGO, os e-mails de pedido pago são enviados.
// =========================================================
export async function PUT(request: Request, { params }: Contexto) {
  try {
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    const novoStatus = lerStatus(body?.status)

    if (!id || !novoStatus) {
      return NextResponse.json(
        { error: `Status inválido. Use: ${Object.values(StatusPedido).join(', ')}.` },
        { status: 400 }
      )
    }

    const resultado = await alterarStatusPedido(id, novoStatus, { origem: 'admin' })

    if (!resultado.mudou && resultado.motivo === 'Pedido não encontrado.') {
      return NextResponse.json({ error: resultado.motivo }, { status: 404 })
    }
    if (!resultado.mudou && resultado.status !== novoStatus) {
      return NextResponse.json({ error: resultado.motivo }, { status: 409 })
    }

    const falhasTiny = resultado.tiny.filter((t) => !t.sucesso)
    const pedido = await prisma.pedido.findUnique({
      where: { id },
      include: { cliente: true, itens: { include: { produto: true } } },
    })

    return NextResponse.json({
      sucesso: true,
      mensagem: !resultado.mudou
        ? resultado.motivo
        : resultado.movimentoEstoque === 'baixa'
          ? 'Status atualizado e estoque baixado no site e no Tiny.'
          : resultado.movimentoEstoque === 'devolucao'
            ? 'Status atualizado e estoque devolvido no site e no Tiny.'
            : 'Status atualizado com sucesso.',
      movimentoEstoque: resultado.movimentoEstoque,
      tiny: { sucesso: falhasTiny.length === 0, itens: resultado.tiny },
      emails: resultado.emails,
      pedido,
    })
  } catch (erro: any) {
    console.error('❌ Erro na rota PUT de pedido:', erro)
    return NextResponse.json({ error: erro?.message || 'Erro ao atualizar pedido.' }, { status: 500 })
  }
}

// =========================================================
// DELETE - Exclui a venda.
// Se o estoque já tinha saído (pedido pago/enviado/entregue), ele é
// devolvido no site e no Tiny antes de excluir. Pedido pendente ou
// cancelado não tinha estoque retirado, então só é excluído.
// =========================================================
export async function DELETE(_request: Request, { params }: Contexto) {
  try {
    const { id } = await params
    if (!id) {
      return NextResponse.json({ error: 'ID do pedido não informado.' }, { status: 400 })
    }

    const pedido = await prisma.pedido.findUnique({ where: { id }, select: { status: true } })
    if (!pedido) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
    }

    let devolvido = false
    if (estoqueRetirado(pedido.status)) {
      const resultado = await alterarStatusPedido(id, StatusPedido.CANCELADO, { origem: 'admin-exclusao' })
      if (!resultado.mudou) {
        return NextResponse.json(
          { error: resultado.motivo || 'Não foi possível devolver o estoque.' },
          { status: 409 }
        )
      }
      devolvido = resultado.movimentoEstoque === 'devolucao'
    }

    await prisma.$transaction([
      prisma.itemPedido.deleteMany({ where: { pedidoId: id } }),
      prisma.pedido.delete({ where: { id } }),
    ])

    return NextResponse.json({
      sucesso: true,
      mensagem: devolvido
        ? 'Venda excluída e itens devolvidos ao estoque do site e do Tiny.'
        : 'Venda excluída (ela não tinha baixado estoque).',
    })
  } catch (erro: any) {
    console.error('❌ Erro ao excluir venda:', erro)
    return NextResponse.json({ error: erro?.message || 'Erro ao tentar excluir a venda.' }, { status: 500 })
  }
}
