// Limpeza diária (cron na VPS): apaga testes não concluídos com mais de 90 dias, sessões vencidas,
// links de acesso antigos e usuários anônimos sem nenhum teste.
// Uso: node --env-file=/etc/eneagrama/eneagrama.env scripts/limpeza.mjs
import mysql from "mysql2/promise";

const c = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: "Z" });
const passos = [
  ["testes não concluídos > 90 dias", "DELETE FROM avaliacoes WHERE status <> 'concluida' AND criada_em < UTC_TIMESTAMP() - INTERVAL 90 DAY"],
  ["sessões vencidas", "DELETE FROM sessoes WHERE expira_em < UTC_TIMESTAMP()"],
  ["links de acesso > 7 dias", "DELETE FROM links_acesso WHERE criado_em < UTC_TIMESTAMP() - INTERVAL 7 DAY"],
  ["usuários anônimos sem testes > 7 dias", `DELETE u FROM usuarios u LEFT JOIN avaliacoes a ON a.usuario_id = u.id
     WHERE u.email IS NULL AND a.id IS NULL AND u.criado_em < UTC_TIMESTAMP() - INTERVAL 7 DAY`],
];
for (const [nome, sql] of passos) {
  const [r] = await c.query(sql);
  console.log(`${new Date().toISOString()} ${nome}: ${r.affectedRows}`);
}
await c.end();
