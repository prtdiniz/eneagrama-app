import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { json } from "@/lib/avaliacao";
import { stripe, SITE } from "@/lib/stripe";
import { precoUnitarioB2B } from "@/lib/precos";

/** Gestor compra créditos antecipados (preço unitário pela faixa de volume). */
export async function POST(req: Request) {
  const user = await usuarioAtual();
  if (!user?.email) return json({ erro: "faça login" }, 401);
  const { instituicaoId, quantidade } = await req.json().catch(() => ({}));
  const qtd = Math.floor(Number(quantidade));
  const unit = precoUnitarioB2B(qtd);
  if (!unit) return json({ erro: "Quantidade fora das faixas disponíveis." }, 400);
  const db = supabaseAdmin();
  const { data: inst } = await db.from("instituicoes").select("id, nome, gestor_email").eq("id", String(instituicaoId ?? "")).maybeSingle();
  if (!inst || inst.gestor_email.toLowerCase() !== user.email.toLowerCase()) return json({ erro: "sem acesso" }, 403);
  const s = await stripe().checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card", "pix", "boleto"],
    line_items: [{ quantity: qtd, price_data: { currency: "brl", unit_amount: unit, product_data: { name: `Créditos de relatório completo (${inst.nome})` } } }],
    customer_email: user.email,
    metadata: { tipo: "creditos", instituicao_id: inst.id, quantidade: String(qtd) },
    success_url: `${SITE()}/instituicao?compra=1`,
    cancel_url: `${SITE()}/instituicao`,
    locale: "pt-BR",
  });
  await db.from("pagamentos").insert({ stripe_session_id: s.id, tipo: "creditos", instituicao_id: inst.id, quantidade: qtd, valor_centavos: unit * qtd });
  return json({ url: s.url });
}
