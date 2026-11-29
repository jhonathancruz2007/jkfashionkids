import { NextRequest, NextResponse } from "next/server";
import { sincronizarEstoqueProduto } from "@/lib/tiny";

// GET - Estoque ao vivo do produto no Tiny (cache de 60s).
// Também grava no banco o que mudou, para o carrinho e o checkout
// validarem pelo mesmo número que a página mostra.
// Responde { aoVivo: false } quando o Tiny não está disponível;
// nesse caso a página continua usando o estoque salvo no banco.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { aoVivo, estoque: vivo } = await sincronizarEstoqueProduto(id);

    if (!aoVivo || !vivo) {
      return NextResponse.json({ aoVivo: false });
    }

    return NextResponse.json({
      aoVivo: true,
      estoque: vivo.estoque,
      ...(vivo.temVariacoes && {
        estoquePorTamanho: vivo.estoquePorTamanho,
        estoquePorCor: vivo.estoquePorCor,
      }),
      atualizadoEm: vivo.atualizadoEm,
    });
  } catch (error) {
    console.error("Erro ao buscar estoque ao vivo:", error);
    return NextResponse.json({ aoVivo: false });
  }
}
