import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { executar, linha, transacao } from "@/lib/db";

/** Confirma pagamentos (cartão na hora; Pix e boleto chegam como async_payment_succeeded). Idempotente. */
export async function POST(req: Request) {
  const corpo = await req.text();
  let ev: Stripe.Event;
  try {
    ev = stripe().webhooks.constructEvent(corpo, req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("assinatura inválida", { status: 400 });
  }
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    const s = ev.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== "paid") return new Response("aguardando");
    await transacao(async (c) => {
      const p = await linha<{ tipo: string; avaliacao_id: string | null; instituicao_id: string | null; quantidade: number; status: string }>(
        "SELECT tipo, avaliacao_id, instituicao_id, quantidade, status FROM pagamentos WHERE stripe_session_id = ? FOR UPDATE", [s.id], c);
      if (!p || p.status === "pago") return;
      await executar("UPDATE pagamentos SET status = 'pago', pago_em = UTC_TIMESTAMP() WHERE stripe_session_id = ?", [s.id], c);
      if (p.tipo === "relatorio" && p.avaliacao_id)
        await executar("UPDATE avaliacoes SET liberado = 1, liberado_por = 'pagamento' WHERE id = ?", [p.avaliacao_id], c);
      else if (p.tipo === "creditos" && p.instituicao_id)
        await executar("UPDATE instituicoes SET creditos = creditos + ? WHERE id = ?", [p.quantidade, p.instituicao_id], c);
    });
  } else if (ev.type === "checkout.session.async_payment_failed" || ev.type === "checkout.session.expired") {
    const s = ev.data.object as Stripe.Checkout.Session;
    await executar("UPDATE pagamentos SET status = 'falhou' WHERE stripe_session_id = ? AND status = 'pendente'", [s.id]);
  }
  return new Response("ok");
}
