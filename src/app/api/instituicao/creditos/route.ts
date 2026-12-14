import { randomUUID } from "node:crypto";
import { usuarioAtual } from "@/lib/auth";
import { executar, linha } from "@/lib/db";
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
  const inst = await linha<{ id: string; nome: string; gestor_email: string }>("SELECT id, nome, gestor_email FROM instituicoes WHERE id = ?", [String(instituicaoId ?? "")]);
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
  await executar("INSERT INTO pagamentos (id, stripe_session_id, tipo, instituicao_id, quantidade, valor_centavos) VALUES (?, ?, 'creditos', ?, ?, ?)",
    [randomUUID(), s.id, inst.id, qtd, unit * qtd]);
  return json({ url: s.url });
}
