import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";

/** Confirma pagamentos (cartão na hora; Pix e boleto chegam como async_payment_succeeded). */
export async function POST(req: Request) {
  const corpo = await req.text();
  let ev: Stripe.Event;
  try {
    ev = stripe().webhooks.constructEvent(corpo, req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("assinatura inválida", { status: 400 });
  }
  const db = supabaseAdmin();
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    const s = ev.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== "paid") return new Response("aguardando");
    const { data: linhas } = await db.rpc("confirmar_pagamento", { p_session: s.id });
    const p = Array.isArray(linhas) ? linhas[0] : null;
    if (p?.tipo === "relatorio" && p.avaliacao_id) {
      await db.from("avaliacoes").update({ liberado: true, liberado_por: "pagamento" }).eq("id", p.avaliacao_id);
    } else if (p?.tipo === "creditos" && p.instituicao_id) {
      await db.rpc("adicionar_creditos", { p_inst: p.instituicao_id, p_qtd: p.quantidade });
    }
  } else if (ev.type === "checkout.session.async_payment_failed" || ev.type === "checkout.session.expired") {
    const s = ev.data.object as Stripe.Checkout.Session;
    await db.from("pagamentos").update({ status: "falhou" }).eq("stripe_session_id", s.id).eq("status", "pendente");
  }
  return new Response("ok");
}
