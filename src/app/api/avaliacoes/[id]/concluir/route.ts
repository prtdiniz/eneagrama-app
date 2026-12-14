import { usuarioAtual } from "@/lib/auth";
import { executar, jsonDb, linha, transacao } from "@/lib/db";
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
  if (r.precisaDesempate && r.desempate.respondidos < 7) {
    await executar("UPDATE avaliacoes SET status = 'desempate' WHERE id = ?", [a.id]);
    return json({ status: "desempate", itens: r.desempate.itens.map((i) => ({ pergunta: i.pergunta, fa: i.fa, fb: i.fb })) });
  }
  await transacao(async (c) => {
    await executar("UPDATE avaliacoes SET resultado = ?, status = 'concluida', concluida_em = UTC_TIMESTAMP() WHERE id = ?", [jsonDb(r), a.id], c);
    if (!a.instituicao_id) return;
    // consome 1 crédito da instituição, se houver, e libera o completo
    const inst = await linha<{ creditos: number }>("SELECT creditos FROM instituicoes WHERE id = ? FOR UPDATE", [a.instituicao_id], c);
    if (inst && inst.creditos > 0) {
      await executar("UPDATE instituicoes SET creditos = creditos - 1 WHERE id = ?", [a.instituicao_id], c);
      await executar("UPDATE avaliacoes SET liberado = 1, liberado_por = 'credito' WHERE id = ?", [a.id], c);
    }
  });
  return json({ status: "concluida" });
}
