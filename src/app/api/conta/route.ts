import { encerrarSessao, usuarioAtual } from "@/lib/auth";
import { executar } from "@/lib/db";
import { json } from "@/lib/avaliacao";

/** Exclui a conta e todos os dados da pessoa (LGPD, art. 18). Testes, relatórios e sessões saem em cascata. */
export async function DELETE() {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  await encerrarSessao();
  if (user.email) await executar("DELETE FROM links_acesso WHERE email = ?", [user.email]);
  await executar("DELETE FROM usuarios WHERE id = ?", [user.id]);
  return json({ ok: true });
}
