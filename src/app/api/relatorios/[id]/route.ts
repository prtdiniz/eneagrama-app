import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { avaliacaoDoUsuario, json } from "@/lib/avaliacao";
import { gerarRelatorio, type Versao } from "@/lib/relatorio";

export const maxDuration = 300;

/** Devolve o relatório pedido; gera com IA na primeira vez. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a || a.status !== "concluida") return json({ erro: "resultado não encontrado" }, 404);
  const b = await req.json().catch(() => ({}));
  const versao: Versao = b.versao === "completo" ? "completo" : "gratuito";
  if (versao === "completo" && !a.liberado) return json({ erro: "relatório completo não liberado" }, 402);
  const db = supabaseAdmin();
  const { data: existente } = await db.from("relatorios").select("conteudo, origem").eq("avaliacao_id", a.id).eq("versao", versao).maybeSingle();
  if (existente) return json(existente);
  const g = await gerarRelatorio(versao, a.pessoa, a.resultado);
  await db.from("relatorios").upsert(
    { avaliacao_id: a.id, versao, conteudo: g.conteudo, origem: g.origem, erros: g.erros.length ? g.erros : null },
    { onConflict: "avaliacao_id,versao", ignoreDuplicates: true },
  );
  const { data } = await db.from("relatorios").select("conteudo, origem").eq("avaliacao_id", a.id).eq("versao", versao).single();
  return json(data);
}
