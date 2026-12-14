import { randomUUID } from "node:crypto";
import { usuarioAtual } from "@/lib/auth";
import { executar } from "@/lib/db";
import { avaliacaoDoUsuario, json } from "@/lib/avaliacao";
import { stripe, SITE } from "@/lib/stripe";
import { PRECO_B2C_CENTAVOS } from "@/lib/precos";

/** Cria o checkout do Stripe (Pix ou cartão) para liberar o relatório completo. */
export async function POST(req: Request) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const { avaliacaoId } = await req.json().catch(() => ({}));
  const a = await avaliacaoDoUsuario(String(avaliacaoId ?? ""), user.id);
  if (!a || a.status !== "concluida") return json({ erro: "resultado não encontrado" }, 404);
  if (a.liberado) return json({ erro: "já liberado" }, 409);
  const s = await stripe().checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card", "pix"],
    line_items: [{ quantity: 1, price_data: { currency: "brl", unit_amount: PRECO_B2C_CENTAVOS, product_data: { name: "Relatório completo de Eneagrama" } } }],
    customer_email: user.email || undefined,
    metadata: { tipo: "relatorio", avaliacao_id: a.id },
    success_url: `${SITE()}/resultado/${a.id}?pago=1`,
    cancel_url: `${SITE()}/resultado/${a.id}`,
    locale: "pt-BR",
  });
  await executar("INSERT INTO pagamentos (id, stripe_session_id, tipo, avaliacao_id, valor_centavos) VALUES (?, ?, 'relatorio', ?, ?)",
    [randomUUID(), s.id, a.id, PRECO_B2C_CENTAVOS]);
  return json({ url: s.url });
}
