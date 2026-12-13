import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { json } from "@/lib/avaliacao";

/** Exclui a conta e todos os dados da pessoa (LGPD, art. 18). */
export async function DELETE() {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const { error } = await supabaseAdmin().auth.admin.deleteUser(user.id);
  if (error) return json({ erro: "Não foi possível excluir agora." }, 500);
  return json({ ok: true });
}
