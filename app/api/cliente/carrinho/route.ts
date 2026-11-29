import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { jwtVerify } from "jose"
import { chaveJwt } from "@/lib/jwt"
import { obterEstoqueDisponivel, precoDeVenda } from "@/lib/estoque"

function normalizarTamanho(valor: unknown): string {
  return String(valor ?? "").trim()
}

function normalizarCor(valor: unknown): string | null {
  const cor = String(valor ?? "").trim()
  return cor ? cor : null
}

// Auxiliar para extrair o cliente autenticado a partir do JWT
async function getClienteLogado() {
  const cookieStore = await cookies()
  const token = cookieStore.get("cliente_token")?.value

  if (!token) return null

  try {
    const secret = chaveJwt()
    const { payload } = await jwtVerify(token, secret)
    const clienteId = payload.id as string

    if (!clienteId) return null

    return await prisma.cliente.findUnique({ where: { id: clienteId } })
  } catch (error) {
    console.error("Erro ao validar JWT no carrinho:", error)
    return null
  }
}


// 🟢 GET: Busca o carrinho atual do banco
export async function GET() {
  try {
    const cliente = await getClienteLogado()
    if (!cliente) return NextResponse.json({ itens: [] })

    const carrinho = await prisma.carrinho.findUnique({
      where: { clienteId: cliente.id },
      include: {
        itens: {
          include: { produto: true },
        },
      },
    })

    if (!carrinho) return NextResponse.json({ itens: [] })

    const itensFormatados = carrinho.itens.map((item) => {
      const precoCalculado = precoDeVenda(item.produto)

      return {
        id: item.produtoId,
        itemId: item.id,
        produtoId: item.produtoId,
        nome: item.produto.nome,
        preco: precoCalculado,
        precoOriginal: Number(item.produto.preco || 0),
        imagemUrl: item.produto.imagemUrl,
        tamanho: item.tamanho,
        cor: item.cor || null,
        quantidade: item.quantidade,
      }
    })

    return NextResponse.json(
      { itens: itensFormatados },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    )
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// 🟢 POST: Adiciona item ao carrinho preservando TAMANHO + COR
export async function POST(req: Request) {
  try {
    const cliente = await getClienteLogado()
    if (!cliente) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await req.json()
    const produtoId = String(body?.produtoId || "").trim()
    const tamanho = normalizarTamanho(body?.tamanho)
    const cor = normalizarCor(body?.cor)
    const qtdDesejada = Number(body?.quantidade) || 1

    if (!produtoId) {
      return NextResponse.json(
        { sucesso: false, mensagem: "Produto não informado." },
        { status: 400 }
      )
    }

    const produto = await prisma.produto.findUnique({
      where: { id: produtoId },
      select: {
        id: true,
        nome: true,
        estoque: true,
        estoquePorTamanho: true,
        estoquePorCor: true,
      },
    })

    if (!produto) {
      return NextResponse.json(
        { sucesso: false, mensagem: "Produto não encontrado." },
        { status: 200 }
      )
    }

    const estoqueMaximo = obterEstoqueDisponivel(produto, tamanho, cor)

    let carrinho = await prisma.carrinho.findUnique({
      where: { clienteId: cliente.id },
    })

    if (!carrinho) {
      carrinho = await prisma.carrinho.create({
        data: { clienteId: cliente.id },
      })
    }

    // IMPORTANTE: o item agora é identificado por PRODUTO + TAMANHO + COR.
    // Isso permite ter, por exemplo, M Azul e M Rosa no mesmo carrinho.
    const itemExistente = await prisma.itemCarrinho.findFirst({
      where: {
        carrinhoId: carrinho.id,
        produtoId,
        tamanho,
        cor,
      },
    })

    const qtdAtualNoCarrinho = itemExistente ? itemExistente.quantidade : 0
    const qtdTotalAposAdicionar = qtdAtualNoCarrinho + qtdDesejada

    if (qtdTotalAposAdicionar > estoqueMaximo) {
      const disponivelParaAdicionar = estoqueMaximo - qtdAtualNoCarrinho

      if (disponivelParaAdicionar <= 0) {
        return NextResponse.json(
          {
            sucesso: false,
            mensagem: cor
              ? `Você já possui todas as ${estoqueMaximo} unidade(s) disponíveis da cor ${cor}${tamanho ? ` no tamanho ${tamanho}` : ""} no seu carrinho.`
              : `Você já possui todas as ${estoqueMaximo} unidade(s) do tamanho (${tamanho || "padrão"}) no seu carrinho.`,
          },
          { status: 200 }
        )
      }

      return NextResponse.json(
        {
          sucesso: false,
          mensagem: cor
            ? `Restam apenas ${estoqueMaximo} unidade(s) disponíveis da cor ${cor}${tamanho ? ` no tamanho ${tamanho}` : ""}. Você já possui ${qtdAtualNoCarrinho} no carrinho e só pode adicionar mais ${disponivelParaAdicionar}.`
            : `Restam apenas ${estoqueMaximo} unidade(s) em estoque. Você já possui ${qtdAtualNoCarrinho} no carrinho e só pode adicionar mais ${disponivelParaAdicionar}.`,
        },
        { status: 200 }
      )
    }

    if (itemExistente) {
      await prisma.itemCarrinho.update({
        where: { id: itemExistente.id },
        data: { quantidade: qtdTotalAposAdicionar },
      })
    } else {
      await prisma.itemCarrinho.create({
        data: {
          carrinhoId: carrinho.id,
          produtoId,
          tamanho,
          cor,
          quantidade: qtdDesejada,
        },
      })
    }

    return NextResponse.json({
      sucesso: true,
      item: {
        produtoId,
        tamanho,
        cor,
        quantidade: itemExistente ? qtdTotalAposAdicionar : qtdDesejada,
      },
    })
  } catch (error: any) {
    console.error("Erro ao adicionar item ao carrinho:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// 🟢 PATCH: Atualiza quantidade preservando PRODUTO + TAMANHO + COR
export async function PATCH(req: Request) {
  try {
    const cliente = await getClienteLogado()
    if (!cliente) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await req.json()
    const produtoId = String(body?.produtoId || "").trim()
    const tamanho = normalizarTamanho(body?.tamanho)
    const cor = normalizarCor(body?.cor)
    const novaQtd = Number(body?.quantidade)

    const carrinho = await prisma.carrinho.findUnique({
      where: { clienteId: cliente.id },
    })
    if (!carrinho) return NextResponse.json({ sucesso: true })

    const item = await prisma.itemCarrinho.findFirst({
      where: {
        carrinhoId: carrinho.id,
        produtoId,
        tamanho,
        cor,
      },
    })

    if (novaQtd <= 0) {
      if (item) {
        await prisma.itemCarrinho.delete({ where: { id: item.id } })
      }

      return NextResponse.json({ sucesso: true })
    }

    const produto = await prisma.produto.findUnique({
      where: { id: produtoId },
      select: {
        estoque: true,
        estoquePorTamanho: true,
        estoquePorCor: true,
      },
    })

    const estoqueMaximo = obterEstoqueDisponivel(produto, tamanho, cor)

    if (novaQtd > estoqueMaximo) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: cor
            ? `Limite atingido para ${cor}${tamanho ? ` / ${tamanho}` : ""}. Máximo disponível em estoque: ${estoqueMaximo}`
            : `Limite atingido. Máximo disponível em estoque: ${estoqueMaximo}`,
        },
        { status: 200 }
      )
    }

    if (item) {
      await prisma.itemCarrinho.update({
        where: { id: item.id },
        data: { quantidade: novaQtd },
      })
    }

    return NextResponse.json({ sucesso: true })
  } catch (error: any) {
    console.error("Erro ao atualizar item do carrinho:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// 🟢 DELETE: Remove item preservando PRODUTO + TAMANHO + COR
export async function DELETE(req: Request) {
  try {
    const cliente = await getClienteLogado()
    if (!cliente) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const produtoId = String(body?.produtoId || "").trim()
    const tamanho = body?.tamanho !== undefined ? normalizarTamanho(body.tamanho) : ""
    const cor = normalizarCor(body?.cor)
    const limparTudo = Boolean(body?.limparTudo)

    const carrinho = await prisma.carrinho.findUnique({
      where: { clienteId: cliente.id },
    })
    if (!carrinho) return NextResponse.json({ sucesso: true })

    if (limparTudo) {
      await prisma.itemCarrinho.deleteMany({
        where: { carrinhoId: carrinho.id },
      })
    } else if (produtoId && body?.tamanho !== undefined) {
      await prisma.itemCarrinho.deleteMany({
        where: {
          carrinhoId: carrinho.id,
          produtoId,
          tamanho,
          cor,
        },
      })
    }

    return NextResponse.json({ sucesso: true })
  } catch (error: any) {
    console.error("Erro ao remover item do carrinho:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
