import { timingSafeEqual } from "node:crypto";
import { executar } from "@/lib/db";

/**
 * Limpeza diária, chamada pelo Cron Job do hPanel:
 *   curl -s "https://eneagrama.nasafa.com.br/api/tarefas/limpeza?chave=SUA_CRON_SECRET"
 * Apaga testes não concluídos com mais de 90 dias, sessões vencidas, links antigos e usuários anônimos sem teste.
 */
export async function GET(req: Request) {
  const chave = new URL(req.url).searchParams.get("chave") ?? "";
  const certa = process.env.CRON_SECRET ?? "";
  if (!certa || chave.length !== certa.length || !timingSafeEqual(Buffer.from(chave), Buffer.from(certa)))
    return new Response("sem acesso", { status: 403 });
  const passos: [string, string][] = [
    ["testes_abandonados", "DELETE FROM avaliacoes WHERE status <> 'concluida' AND criada_em < UTC_TIMESTAMP() - INTERVAL 90 DAY"],
    ["sessoes_vencidas", "DELETE FROM sessoes WHERE expira_em < UTC_TIMESTAMP()"],
    ["links_antigos", "DELETE FROM links_acesso WHERE criado_em < UTC_TIMESTAMP() - INTERVAL 7 DAY"],
    ["anonimos_sem_teste", `DELETE u FROM usuarios u LEFT JOIN avaliacoes a ON a.usuario_id = u.id
       WHERE u.email IS NULL AND a.id IS NULL AND u.criado_em < UTC_TIMESTAMP() - INTERVAL 7 DAY`],
  ];
  const resultado: Record<string, number> = {};
  for (const [nome, sql] of passos) resultado[nome] = (await executar(sql)).affectedRows;
  return Response.json(resultado);
}
