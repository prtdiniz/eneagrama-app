import { criarLinkAcesso, emailValido, usuarioAtual } from "@/lib/auth";
import { enviarLinkAcesso } from "@/lib/email";
import { json } from "@/lib/avaliacao";
import { SITE } from "@/lib/stripe";

/** Envia o link de acesso por e-mail. Se a pessoa está numa sessão anônima, o e-mail é ligado aos testes dela. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!emailValido(email)) return json({ erro: "E-mail inválido." }, 400);
  const atual = await usuarioAtual();
  const anonimo = atual && !atual.email ? atual.id : null;
  const token = await criarLinkAcesso(email, anonimo, String(b.proximo ?? "/minha-conta"));
  if (!token) return json({ erro: "Muitos pedidos para este e-mail. Tente de novo em uma hora." }, 429);
  try {
    await enviarLinkAcesso(email, `${SITE()}/auth/callback?token=${token}`);
  } catch (e) {
    console.error("[email] falha ao enviar", e);
    return json({ erro: "Não foi possível enviar o e-mail agora." }, 502);
  }
  return json({ ok: true });
}
