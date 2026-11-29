import { NextResponse } from "next/server";
import { confirmarPagamentoOnline, ErroPagamento } from "@/lib/pedidos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Webhook da InfinitePay (enviado como webhook_url na criação do link).
// Corpo: { invoice_slug, amount, paid_amount, installments, capture_method,
//          transaction_nsu, order_nsu, receipt_url, items }
// O corpo NÃO é confiável por si só: o pagamento é confirmado consultando
// a InfinitePay (payment_check) antes de qualquer mudança no pedido.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const texto = (v: unknown) => (v ? String(v).trim() : null);

  const orderId = texto(body?.order_nsu);
  const transactionNsu = texto(body?.transaction_nsu);
  const slug = texto(body?.invoice_slug) || texto(body?.slug);

  if (!orderId) {
    return NextResponse.json({ error: "order_nsu não informado." }, { status: 400 });
  }

  try {
    const { jaEstavaPago, alteracao } = await confirmarPagamentoOnline({
      orderId,
      transactionNsu,
      slug,
      origem: "webhook",
    });

    return NextResponse.json({
      received: true,
      orderId,
      alreadyPaid: jaEstavaPago,
      estoqueBaixado: alteracao?.movimentoEstoque === "baixa",
    });
  } catch (error: any) {
    console.error(`❌ Webhook InfinitePay (pedido ${orderId}):`, error?.message || error);
    // 400 = a InfinitePay pode reenviar; 404/409 são definitivos
    const status = error instanceof ErroPagamento ? error.status : 400;
    return NextResponse.json({ error: error?.message || "Erro no processamento do webhook." }, { status });
  }
}
