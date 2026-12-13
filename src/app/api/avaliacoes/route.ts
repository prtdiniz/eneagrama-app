import { supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { json } from "@/lib/avaliacao";

const OPCOES = {
  tratamento: ["neutro", "feminino", "masculino"],
  faixa: ["adulto", "jovem", "adolescente"],
  contexto: ["empresa", "escola", "pessoal"],
};
const LIMITE_DIA = 5;

export async function POST(req: Request) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "Sessão não encontrada. Recarregue a página." }, 401);
  const b = await req.json().catch(() => ({}));
  if (b.consentimento !== true) return json({ erro: "É preciso aceitar a política de privacidade." }, 400);
  const p = b.pessoa ?? {};
  const pessoa = {
    nome: String(p.nome ?? "").trim().slice(0, 40) || "Você",
    tratamento: OPCOES.tratamento.includes(p.tratamento) ? p.tratamento : "neutro",
    faixa: OPCOES.faixa.includes(p.faixa) ? p.faixa : "adulto",
    contexto: OPCOES.contexto.includes(p.contexto) ? p.contexto : "pessoal",
    papel: String(p.papel ?? "").trim().slice(0, 80),
    objetivo: "",
  };
  const db = supabaseAdmin();
  const desde = new Date(Date.now() - 864e5).toISOString();
  const { count } = await db.from("avaliacoes").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("criada_em", desde);
  if ((count ?? 0) >= LIMITE_DIA) return json({ erro: "Limite de testes por dia atingido. Tente amanhã." }, 429);

  let instituicao_id: string | null = null;
  const codigo = String(b.codigo ?? "").trim().toUpperCase();
  if (codigo) {
    const { data: inst } = await db.from("instituicoes").select("id, tipo").eq("codigo_convite", codigo).maybeSingle();
    if (!inst) return json({ erro: "Código de instituição não encontrado." }, 400);
    instituicao_id = inst.id;
    pessoa.contexto = inst.tipo;
    if (inst.tipo === "empresa" && pessoa.faixa === "adolescente") pessoa.faixa = "jovem";
  } else if (pessoa.faixa === "adolescente") {
    return json({ erro: "Para menores de 18 anos, o teste é feito pela escola, com código de instituição." }, 400);
  }
  const { data, error } = await db.from("avaliacoes")
    .insert({ user_id: user.id, instituicao_id, pessoa, consentimento_em: new Date().toISOString() })
    .select("id").single();
  if (error) return json({ erro: "Não foi possível iniciar o teste." }, 500);
  return json({ id: data.id });
}
