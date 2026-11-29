import { NextResponse } from "next/server";
import { confirmarPagamentoOnline, ErroPagamento } from "@/lib/pedidos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Chamado pela página /pedido/sucesso quando o cliente volta da InfinitePay.
// A confirmação "oficial" é o webhook (/api/webhooks/infinitepay); esta rota
// é o caminho de reserva. As duas usam confirmarPagamentoOnline(), que só
// baixa o estoque uma vez.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const texto = (v: unknown) => (v ? String(v).trim() : null);

    const orderId = texto(body?.orderId) || texto(body?.order_nsu) || "";
    const transactionNsu = texto(body?.transactionId) || texto(body?.transaction_nsu);
    const slug = texto(body?.slug);
    const receiptUrl = texto(body?.receipt_url);
    const captureMethod = texto(body?.capture_method);

    if (!orderId) {
      return NextResponse.json({ success: false, error: "ID do pedido não informado." }, { status: 400 });
    }

    const { jaEstavaPago, pagamento, alteracao } = await confirmarPagamentoOnline({
      orderId,
      transactionNsu,
      slug,
      origem: "pagina-sucesso",
    });

    const falhasTiny = (alteracao?.tiny ?? []).filter((t) => !t.sucesso);

    return NextResponse.json({
      success: true,
      orderId,
      alreadyPaid: jaEstavaPago,
      pagamento: {
        verificado: Boolean(pagamento),
        paid: pagamento ? pagamento.paid === true : undefined,
        amount: pagamento?.amount ?? null,
        paidAmount: pagamento?.paid_amount ?? null,
        captureMethod: pagamento?.capture_method || captureMethod || null,
        transactionNsu: pagamento?.transaction_nsu || transactionNsu || null,
        slug,
        receiptUrl,
      },
      baixaEstoque: {
        executada: alteracao?.movimentoEstoque === "baixa",
        itens: alteracao?.itens ?? [],
        ...(jaEstavaPago && { motivo: "Pedido já estava confirmado." }),
      },
      tiny: { sucesso: falhasTiny.length === 0, itens: alteracao?.tiny ?? [] },
      emails: alteracao?.emails ?? null,
      message: jaEstavaPago
        ? "Pedido já estava confirmado anteriormente."
        : falhasTiny.length === 0
          ? "Pagamento verificado e estoque processado com sucesso."
          : "Pagamento verificado e estoque do site baixado. Algumas baixas no Tiny ficaram na fila para nova tentativa.",
    });
  } catch (error: any) {
    console.error("❌ Erro ao confirmar o pedido:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Erro interno ao processar a confirmação do pedido." },
      { status: error instanceof ErroPagamento ? error.status : 500 }
    );
  }
}
