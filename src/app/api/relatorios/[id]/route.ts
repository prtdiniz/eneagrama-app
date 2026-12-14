import { randomUUID } from "node:crypto";
import { usuarioAtual } from "@/lib/auth";
import { executar, js, jsonDb, linha } from "@/lib/db";
import { avaliacaoDoUsuario, json, type Avaliacao } from "@/lib/avaliacao";
import { gerarRelatorio, type Versao } from "@/lib/relatorio";

/**
 * A geração por IA leva de 20 segundos a 2 minutos. Para não depender do tempo limite do proxy da hospedagem,
 * ela roda em segundo plano: a primeira chamada responde 202 e a página consulta de novo a cada poucos segundos.
 */
const g = globalThis as unknown as { __gerando?: Map<string, Promise<void>> };
const gerando = (g.__gerando ??= new Map());

const buscar = async (id: string, versao: Versao) => {
  const r = await linha<{ conteudo: unknown; origem: string }>("SELECT conteudo, origem FROM relatorios WHERE avaliacao_id = ? AND versao = ?", [id, versao]);
  return r ? { conteudo: js(r.conteudo), origem: r.origem } : null;
};

function iniciar(a: Avaliacao, versao: Versao) {
  const chave = `${a.id}:${versao}`;
  if (gerando.has(chave)) return;
  const tarefa = (async () => {
    try {
      const r = await gerarRelatorio(versao, a.pessoa, a.resultado);
      await executar(
        "INSERT IGNORE INTO relatorios (id, avaliacao_id, versao, conteudo, origem, erros) VALUES (?, ?, ?, ?, ?, ?)",
        [randomUUID(), a.id, versao, jsonDb(r.conteudo), r.origem, r.erros.length ? jsonDb(r.erros) : null],
      );
    } catch (e) {
      console.error("[relatorio] falha", chave, e);
    } finally {
      gerando.delete(chave);
    }
  })();
  gerando.set(chave, tarefa);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioAtual();
  if (!user) return json({ erro: "não autenticado" }, 401);
  const a = await avaliacaoDoUsuario((await params).id, user.id);
  if (!a || a.status !== "concluida") return json({ erro: "resultado não encontrado" }, 404);
  const b = await req.json().catch(() => ({}));
  const versao: Versao = b.versao === "completo" ? "completo" : "gratuito";
  if (versao === "completo" && !a.liberado) return json({ erro: "relatório completo não liberado" }, 402);
  const pronto = await buscar(a.id, versao);
  if (pronto) return json(pronto);
  iniciar(a, versao);
  return json({ gerando: true }, 202);
}
