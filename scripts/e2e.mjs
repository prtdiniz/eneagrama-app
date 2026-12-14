// Teste de ponta a ponta contra o app rodando e um MySQL/MariaDB com db/schema.sql aplicado.
// Uso: npm run build e o app rodando (com .env.local), em outro terminal: node --env-file=.env.local scripts/e2e.mjs [caminho-do-log-do-app]
import mysql from "mysql2/promise";
import Stripe from "stripe";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const APP = "http://localhost:3000";
const LOG = process.argv[2] ?? "/tmp/next.log";
const db = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: "Z" });
const q = async (sql, p = []) => (await db.query(sql, p))[0];
const um = async (sql, p = []) => (await q(sql, p))[0];
const js = (v) => (typeof v === "string" ? JSON.parse(v) : v);
const ex = JSON.parse(readFileSync("tests/exemplo_planilha.json", "utf8"));
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "OK   " : "FALHA"} ${msg}`); if (!cond) falhas++; };

// cliente HTTP com "pote" de cookies, como um navegador
function navegador() {
  let cookie = "";
  const req = async (caminho, metodo = "GET", corpo) => {
    const r = await fetch(APP + caminho, { method: metodo, redirect: "manual", headers: { cookie, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
    for (const sc of r.headers.getSetCookie()) {
      const [par] = sc.split(";"); const [k, v] = par.split("=");
      const outros = cookie.split("; ").filter((x) => x && !x.startsWith(k + "="));
      cookie = (v ? [...outros, `${k}=${v}`] : outros).join("; ");
    }
    return r;
  };
  const api = async (caminho, metodo = "GET", corpo) => { const r = await req(caminho, metodo, corpo); let d = null; try { d = await r.json(); } catch {} return { status: r.status, d }; };
  const relatorio = async (id, versao) => {
    for (let k = 0; k < 60; k++) {
      const r = await api(`/api/relatorios/${id}`, "POST", { versao });
      if (r.status !== 202) return r;
      await new Promise((ok) => setTimeout(ok, 500));
    }
    return { status: 504, d: null };
  };
  const html = async (caminho) => { const r = await req(caminho); return { status: r.status, t: (await r.text()).replace(/<!-- -->/g, "").replace(/ /g, " ") }; };
  return { req, api, html, relatorio, get cookie() { return cookie; } };
}
const ultimoLink = (email) => {
  const linhas = readFileSync(LOG, "utf8").split("\n").filter((l) => l.includes(`(sem SMTP) para ${email}:`));
  return linhas.at(-1)?.split(": ").at(-1).trim().replace(/^https?:\/\/[^/]+/, "");
};
const pessoa = { nome: "Mariana", tratamento: "feminino", faixa: "adulto", contexto: "empresa", papel: "analista de marketing" };

// 1. B2C
const p1 = navegador();
let r = await p1.api("/api/avaliacoes", "POST", { pessoa, consentimento: false });
ok(r.status === 400 && !p1.cookie, "exige consentimento (e não cria sessão)");
ok((await p1.api("/api/avaliacoes", "POST", { pessoa: { ...pessoa, faixa: "adolescente" }, consentimento: true })).status === 400, "bloqueia adolescente sem escola");
r = await p1.api("/api/avaliacoes", "POST", { pessoa, consentimento: true });
ok(r.status === 200 && r.d.id && p1.cookie.includes("eneagrama_sessao="), "B2C: cria avaliação e sessão anônima");
const id = r.d.id;
ok((await p1.api(`/api/avaliacoes/${id}/concluir`, "POST")).status === 400, "não conclui com perguntas em branco");
await p1.api(`/api/avaliacoes/${id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par }, objetivo: "Lidar melhor com feedback e terminar projetos" });
r = await p1.api(`/api/avaliacoes/${id}/concluir`, "POST");
ok(r.d?.status === "desempate" && r.d.itens.length === 7, "pede as 7 perguntas de desempate");
await p1.api(`/api/avaliacoes/${id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par, tb: ex.tb } });
r = await p1.api(`/api/avaliacoes/${id}/concluir`, "POST");
ok(r.d?.status === "concluida", "conclui depois do desempate");
const av = await um("SELECT * FROM avaliacoes WHERE id = ?", [id]);
const res = js(av.resultado);
ok(res.tipo === 4 && res.asaTexto === "4w5" && res.integracao === 62.5 && js(av.pessoa).objetivo.startsWith("Lidar"), "resultado gravado igual à planilha (4w5, integração 62,5)");
const outro = navegador();
await outro.api("/api/avaliacoes", "POST", { pessoa, consentimento: true });
ok((await outro.api(`/api/avaliacoes/${id}`)).status === 404, "outra pessoa não acessa a avaliação");
ok((await outro.api(`/api/relatorios/${id}`, "POST", { versao: "gratuito" })).status === 404, "outra pessoa não acessa o relatório");
ok((await navegador().api(`/api/avaliacoes/${id}`)).status === 401, "sem sessão não acessa nada");
r = await p1.api(`/api/relatorios/${id}`, "POST", { versao: "gratuito" });
ok(r.status === 202 && r.d.gerando, "relatório é gerado em segundo plano (202)");
r = await p1.relatorio(id, "gratuito");
ok(r.status === 200 && r.d.conteudo.pontos_fortes.length === 5, `relatório gratuito gerado (origem: ${r.d?.origem})`);
ok((await p1.api(`/api/relatorios/${id}`, "POST", { versao: "completo" })).status === 402, "completo bloqueado antes do pagamento");
let h = await p1.html(`/resultado/${id}`);
ok(h.status === 200 && h.t.includes("Romântico") && h.t.includes("R$ 29,90") && !h.t.includes("Seta verde") && h.t.includes("Guarde o acesso"), "página do resultado gratuita, com paywall de R$ 29,90 e convite para salvar o acesso");

// webhook do Stripe
const stripe = new Stripe("sk_test_fake");
const sessao = "cs_test_" + Date.now();
await q("INSERT INTO pagamentos (id, stripe_session_id, tipo, avaliacao_id, valor_centavos) VALUES (?, ?, 'relatorio', ?, 2990)", [randomUUID(), sessao, id]);
const webhook = (tipo, sid, extra = {}) => {
  const corpo = JSON.stringify({ id: "evt_" + Math.random(), object: "event", type: tipo, data: { object: { id: sid, object: "checkout.session", payment_status: "paid", ...extra } } });
  return fetch(`${APP}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload: corpo, secret: process.env.STRIPE_WEBHOOK_SECRET }) }, body: corpo });
};
ok((await fetch(`${APP}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": "t=1,v1=errado" }, body: "{}" })).status === 400, "webhook rejeita assinatura falsa");
await webhook("checkout.session.completed", sessao, { payment_status: "unpaid" });
ok(!(await um("SELECT liberado FROM avaliacoes WHERE id = ?", [id])).liberado, "Pix ainda não pago: continua bloqueado");
await Promise.all([webhook("checkout.session.async_payment_succeeded", sessao), webhook("checkout.session.async_payment_succeeded", sessao)]);
const av2 = await um("SELECT liberado, liberado_por FROM avaliacoes WHERE id = ?", [id]);
ok(av2.liberado === 1 && av2.liberado_por === "pagamento", "Pix confirmado libera o completo (reentrega simultânea sem erro)");
r = await p1.relatorio(id, "completo");
ok(r.status === 200 && r.d.conteudo.plano.length === 4, `relatório completo gerado (origem: ${r.d?.origem})`);
h = await p1.html(`/resultado/${id}`);
ok(h.t.includes("Seta verde") && h.t.includes("4w5") && !h.t.includes("Desbloquear por"), "página mostra o completo com asa e setas");

// 2. Login por link: salvar acesso, entrar de outro aparelho, juntar testes
ok((await p1.api("/api/auth/link", "POST", { email: "mariana@teste.local", proximo: `/resultado/${id}` })).status === 200, "pede link para salvar o acesso");
await new Promise((s) => setTimeout(s, 300));
let link = ultimoLink("mariana@teste.local");
ok(!!link, "link enviado (registrado no log, sem SMTP)");
let rr = await p1.req(link);
ok(rr.status === 307 && rr.headers.get("location").endsWith(`/resultado/${id}`), "link leva de volta ao resultado");
ok((await um("SELECT email FROM usuarios WHERE id = ?", [av.usuario_id])).email === "mariana@teste.local", "e-mail ligado à conta anônima, sem perder o teste");
ok((await p1.req(link)).headers.get("location").includes("/entrar?expirado=1"), "link não pode ser usado duas vezes");
const celular = navegador();
await celular.api("/api/avaliacoes", "POST", { pessoa, consentimento: true }); // teste anônimo começado no celular
await celular.api("/api/auth/link", "POST", { email: "mariana@teste.local" });
await new Promise((s) => setTimeout(s, 300));
await celular.req(ultimoLink("mariana@teste.local"));
const minha = await celular.html("/minha-conta");
ok(minha.t.includes("mariana@teste.local") && minha.t.includes("Tipo 4"), "entra de outro aparelho e vê o teste");
const n = await um("SELECT COUNT(*) AS n FROM avaliacoes a JOIN usuarios u ON u.id = a.usuario_id WHERE u.email = 'mariana@teste.local'");
ok(Number(n.n) === 2, "o teste começado no celular foi juntado à conta");
for (let k = 0; k < 4; k++) await navegador().api("/api/auth/link", "POST", { email: "mariana@teste.local" });
ok((await navegador().api("/api/auth/link", "POST", { email: "mariana@teste.local" })).status === 429, "limite de 5 links por hora por e-mail");
await celular.api("/api/auth/sair", "POST");
ok((await celular.html("/minha-conta")).status === 307, "sair encerra a sessão");

// 3. B2B
const instId = randomUUID(), codigo = "PILOTO" + Math.floor(Math.random() * 1e4);
await q("INSERT INTO instituicoes (id, nome, tipo, gestor_email, codigo_convite, creditos) VALUES (?, 'Escola Piloto', 'escola', 'gestor@teste.local', ?, 1)", [instId, codigo]);
ok((await navegador().html(`/convite/${codigo}`)).t.includes("Escola Piloto convidou"), "página de convite");
const ids = [];
for (let k = 0; k < 2; k++) {
  const p = navegador();
  const c = await p.api("/api/avaliacoes", "POST", { pessoa: { ...pessoa, faixa: "adolescente" }, consentimento: true, codigo: codigo.toLowerCase() });
  ok(c.status === 200, `participante ${k + 1} entra com o código (adolescente pela escola)`);
  await p.api(`/api/avaliacoes/${c.d.id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par, tb: ex.tb } });
  await p.api(`/api/avaliacoes/${c.d.id}/concluir`, "POST");
  ids.push(c.d.id);
}
const avs = await q("SELECT liberado, liberado_por, pessoa FROM avaliacoes WHERE id IN (?, ?)", ids);
ok(avs.filter((a) => a.liberado).length === 1 && avs.find((a) => a.liberado).liberado_por === "credito", "1 crédito libera só 1 participante");
ok(avs.every((a) => js(a.pessoa).contexto === "escola"), "contexto vem da instituição");
ok((await um("SELECT creditos FROM instituicoes WHERE id = ?", [instId])).creditos === 0, "crédito consumido");
ok((await p1.api("/api/avaliacoes", "POST", { pessoa, consentimento: true, codigo: "NAOEXISTE" })).status === 400, "código inválido é recusado");
const s2 = "cs_test_cred_" + Date.now();
await q("INSERT INTO pagamentos (id, stripe_session_id, tipo, instituicao_id, quantidade, valor_centavos) VALUES (?, ?, 'creditos', ?, 50, 99500)", [randomUUID(), s2, instId]);
await webhook("checkout.session.completed", s2);
ok((await um("SELECT creditos FROM instituicoes WHERE id = ?", [instId])).creditos === 50, "compra de 50 créditos confirmada pelo webhook");
const gestor = navegador();
await gestor.api("/api/auth/link", "POST", { email: "gestor@teste.local", proximo: "/instituicao" });
await new Promise((s) => setTimeout(s, 300));
await gestor.req(ultimoLink("gestor@teste.local"));
h = await gestor.html("/instituicao");
ok(h.t.includes("Escola Piloto") && h.t.includes(codigo) && h.t.includes("a partir de 5 testes"), "painel do gestor: créditos, convite e grupo protegido (< 5)");
ok((await gestor.api("/api/admin/instituicoes", "POST", { nome: "X", gestor_email: "x@x.com" })).status === 403, "gestor não acessa a administração");

// 4. Exclusão de conta
ok((await outro.api("/api/conta", "DELETE")).status === 200, "exclusão de conta");
ok((await outro.api(`/api/avaliacoes/${id}`)).status === 401, "sessão some junto com a conta");

// 5. Limpeza diária (cron)
ok((await fetch(`${APP}/api/tarefas/limpeza?chave=errada`)).status === 403, "limpeza exige a chave");
await q("UPDATE avaliacoes SET criada_em = UTC_TIMESTAMP() - INTERVAL 100 DAY WHERE status <> 'concluida'");
const lp = await (await fetch(`${APP}/api/tarefas/limpeza?chave=${process.env.CRON_SECRET}`)).json();
ok(lp.testes_abandonados >= 1 && (await um("SELECT COUNT(*) AS n FROM avaliacoes WHERE status <> 'concluida'")).n == 0, `limpeza apaga testes abandonados (${lp.testes_abandonados})`);

await db.end();
console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
process.exit(falhas ? 1 : 0);
