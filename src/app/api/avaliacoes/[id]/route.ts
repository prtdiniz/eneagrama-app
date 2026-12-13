import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { avaliacaoDoUsuario, json } from "@/lib/avaliacao";
import { sanitizar } from "@/lib/scoring";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a) return json({ erro: "não encontrada" }, 404);
  return json({ id: a.id, status: a.status, respostas: a.respostas, pessoa: a.pessoa });
}

/** Salva respostas parciais (a cada página) e o objetivo. */
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a) return json({ erro: "não encontrada" }, 404);
  if (a.status === "concluida") return json({ erro: "teste já concluído" }, 409);
  const b = await req.json().catch(() => ({}));
  const upd: Record<string, unknown> = {};
  if (b.respostas) upd.respostas = sanitizar(b.respostas);
  if (typeof b.objetivo === "string") upd.pessoa = { ...a.pessoa, objetivo: b.objetivo.trim().slice(0, 300) };
  if (Object.keys(upd).length) await supabaseAdmin().from("avaliacoes").update(upd).eq("id", a.id);
  return json({ ok: true });
}
