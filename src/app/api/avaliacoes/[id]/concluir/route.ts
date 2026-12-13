import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { avaliacaoDoUsuario, json } from "@/lib/avaliacao";
import { calcular, sanitizar } from "@/lib/scoring";

/** Calcula o resultado no servidor. Se precisar de desempate, devolve as 7 perguntas. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a) return json({ erro: "não encontrada" }, 404);
  if (a.status === "concluida") return json({ status: "concluida" });
  const r = calcular(sanitizar(a.respostas));
  if (!r.completoQuestionario) return json({ erro: "Ainda há perguntas sem resposta." }, 400);
  const db = supabaseAdmin();
  if (r.precisaDesempate && r.desempate.respondidos < 7) {
    await db.from("avaliacoes").update({ status: "desempate" }).eq("id", a.id);
    return json({ status: "desempate", itens: r.desempate.itens.map((i) => ({ pergunta: i.pergunta, fa: i.fa, fb: i.fb })) });
  }
  await db.from("avaliacoes").update({ resultado: r, status: "concluida", concluida_em: new Date().toISOString() }).eq("id", a.id);
  if (a.instituicao_id) await db.rpc("consumir_credito", { p_avaliacao: a.id });
  return json({ status: "concluida" });
}
