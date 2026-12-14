import { randomUUID } from "node:crypto";
import { garantirUsuario } from "@/lib/auth";
import { executar, jsonDb, linha } from "@/lib/db";
import { json } from "@/lib/avaliacao";

const OPCOES = {
  tratamento: ["neutro", "feminino", "masculino"],
  faixa: ["adulto", "jovem", "adolescente"],
  contexto: ["empresa", "escola", "pessoal"],
};
const LIMITE_DIA = 5;

/** Começa um teste. Cria a sessão anônima se a pessoa ainda não tiver uma. */
export async function POST(req: Request) {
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

  let instituicaoId: string | null = null;
  const codigo = String(b.codigo ?? "").trim().toUpperCase();
  if (codigo) {
    const inst = await linha<{ id: string; tipo: string }>("SELECT id, tipo FROM instituicoes WHERE codigo_convite = ?", [codigo]);
    if (!inst) return json({ erro: "Código de instituição não encontrado." }, 400);
    instituicaoId = inst.id;
    pessoa.contexto = inst.tipo;
    if (inst.tipo === "empresa" && pessoa.faixa === "adolescente") pessoa.faixa = "jovem";
  } else if (pessoa.faixa === "adolescente") {
    return json({ erro: "Para menores de 18 anos, o teste é feito pela escola, com código de instituição." }, 400);
  }

  const user = await garantirUsuario();
  const n = await linha<{ n: number }>("SELECT COUNT(*) AS n FROM avaliacoes WHERE usuario_id = ? AND criada_em > UTC_TIMESTAMP() - INTERVAL 1 DAY", [user.id]);
  if (Number(n?.n ?? 0) >= LIMITE_DIA) return json({ erro: "Limite de testes por dia atingido. Tente amanhã." }, 429);
  const id = randomUUID();
  await executar(
    "INSERT INTO avaliacoes (id, usuario_id, instituicao_id, pessoa, respostas, consentimento_em) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())",
    [id, user.id, instituicaoId, jsonDb(pessoa), jsonDb({})],
  );
  return json({ id });
}
