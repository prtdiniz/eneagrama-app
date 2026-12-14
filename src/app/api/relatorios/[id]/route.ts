import { randomUUID } from "node:crypto";
import { usuarioAtual } from "@/lib/auth";
import { executar, js, jsonDb, linha } from "@/lib/db";
import { avaliacaoDoUsuario, json } from "@/lib/avaliacao";
import { gerarRelatorio, type Versao } from "@/lib/relatorio";

export const maxDuration = 300;

const buscar = async (id: string, versao: Versao) => {
  const r = await linha<{ conteudo: unknown; origem: string }>("SELECT conteudo, origem FROM relatorios WHERE avaliacao_id = ? AND versao = ?", [id, versao]);
  return r ? { conteudo: js(r.conteudo), origem: r.origem } : null;
};

/** Devolve o relatório pedido; gera com IA na primeira vez. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a || a.status !== "concluida") return json({ erro: "resultado não encontrado" }, 404);
  const b = await req.json().catch(() => ({}));
  const versao: Versao = b.versao === "completo" ? "completo" : "gratuito";
  if (versao === "completo" && !a.liberado) return json({ erro: "relatório completo não liberado" }, 402);
  const existente = await buscar(a.id, versao);
  if (existente) return json(existente);
  const g = await gerarRelatorio(versao, a.pessoa, a.resultado);
  await executar(
    "INSERT IGNORE INTO relatorios (id, avaliacao_id, versao, conteudo, origem, erros) VALUES (?, ?, ?, ?, ?, ?)",
    [randomUUID(), a.id, versao, jsonDb(g.conteudo), g.origem, g.erros.length ? jsonDb(g.erros) : null],
  );
  return json(await buscar(a.id, versao));
}
