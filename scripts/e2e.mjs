// Teste de ponta a ponta contra o app rodando (npm run build && npm start) e o Supabase local (supabase start).
// Uso: node scripts/e2e.mjs
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import Stripe from "stripe";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const APP = "http://localhost:3000", URL_SB = env.NEXT_PUBLIC_SUPABASE_URL, ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(URL_SB, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const data = JSON.parse(readFileSync("src/lib/data.json", "utf8"));
const ex = JSON.parse(readFileSync("tests/exemplo_planilha.json", "utf8"));
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "OK  " : "FALHA"} ${msg}`); if (!cond) falhas++; };

async function sessaoCookie(session) {
  const jar = {};
  const sb = createServerClient(URL_SB, ANON, { cookies: { getAll: () => Object.entries(jar).map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((c) => (jar[c.name] = c.value)) } });
  await sb.auth.setSession(session);
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
}
async function novaPessoaAnonima() {
  const c = createClient(URL_SB, ANON, { auth: { persistSession: false } });
  const { data: d, error } = await c.auth.signInAnonymously();
  if (error) throw error;
  return { cookie: await sessaoCookie(d.session), user: d.user };
}
const chamar = async (cookie, caminho, metodo = "GET", corpo) => {
  const r = await fetch(APP + caminho, { method: metodo, headers: { cookie, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined, redirect: "manual" });
  let d = null; try { d = await r.json(); } catch {}
  return { status: r.status, d };
};
const pessoa = { nome: "Mariana", tratamento: "feminino", faixa: "adulto", contexto: "empresa", papel: "analista de marketing" };

// 1. B2C: teste completo com desempate, relatório gratuito, pagamento e completo
const p1 = await novaPessoaAnonima();
let r = await chamar(p1.cookie, "/api/avaliacoes", "POST", { pessoa, consentimento: true });
ok(r.status === 200 && r.d.id, "B2C: cria avaliação");
const id = r.d.id;
ok((await chamar(p1.cookie, "/api/avaliacoes", "POST", { pessoa, consentimento: false })).status === 400, "exige consentimento");
ok((await chamar(p1.cookie, "/api/avaliacoes", "POST", { pessoa: { ...pessoa, faixa: "adolescente" }, consentimento: true })).status === 400, "bloqueia adolescente sem escola");
r = await chamar(p1.cookie, `/api/avaliacoes/${id}/concluir`, "POST");
ok(r.status === 400, "não conclui com perguntas em branco");
await chamar(p1.cookie, `/api/avaliacoes/${id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par }, objetivo: "Lidar melhor com feedback e terminar projetos" });
r = await chamar(p1.cookie, `/api/avaliacoes/${id}/concluir`, "POST");
ok(r.d?.status === "desempate" && r.d.itens.length === 7, "pede as 7 perguntas de desempate");
await chamar(p1.cookie, `/api/avaliacoes/${id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par, tb: ex.tb } });
r = await chamar(p1.cookie, `/api/avaliacoes/${id}/concluir`, "POST");
ok(r.d?.status === "concluida", "conclui depois do desempate");
const { data: av } = await admin.from("avaliacoes").select("*").eq("id", id).single();
ok(av.resultado.tipo === 4 && av.resultado.asaTexto === "4w5" && av.resultado.integracao === 62.5 && av.pessoa.objetivo.startsWith("Lidar"), "resultado gravado igual à planilha (4w5, integração 62,5)");
const outro = await novaPessoaAnonima();
ok((await chamar(outro.cookie, `/api/avaliacoes/${id}`)).status === 404, "outra pessoa não acessa a avaliação");
ok((await chamar(outro.cookie, `/api/relatorios/${id}`, "POST", { versao: "gratuito" })).status === 404, "outra pessoa não acessa o relatório");
r = await chamar(p1.cookie, `/api/relatorios/${id}`, "POST", { versao: "gratuito" });
ok(r.status === 200 && r.d.conteudo.pontos_fortes.length === 5, `relatório gratuito gerado (origem: ${r.d?.origem})`);
ok((await chamar(p1.cookie, `/api/relatorios/${id}`, "POST", { versao: "completo" })).status === 402, "completo bloqueado antes do pagamento");
let pg = await fetch(`${APP}/resultado/${id}`, { headers: { cookie: p1.cookie } });
let html = await pg.text();
ok(pg.status === 200 && html.includes("Romântico") && html.replace(/\u00a0/g, " ").includes("R$ 29,90") && !html.includes("Seta verde"), "página do resultado gratuita com paywall de R$ 29,90");

// webhook do Stripe (pagamento Pix confirmado de forma assíncrona)
const sessao = "cs_test_" + Date.now();
await admin.from("pagamentos").insert({ stripe_session_id: sessao, tipo: "relatorio", avaliacao_id: id, valor_centavos: 2990 });
const stripe = new Stripe("sk_test_fake");
const enviarWebhook = async (tipo, extra = {}) => {
  const corpo = JSON.stringify({ id: "evt_" + Math.random(), object: "event", type: tipo, data: { object: { id: sessao, object: "checkout.session", payment_status: "paid", ...extra } } });
  const assinatura = stripe.webhooks.generateTestHeaderString({ payload: corpo, secret: env.STRIPE_WEBHOOK_SECRET });
  return fetch(`${APP}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": assinatura, "Content-Type": "application/json" }, body: corpo });
};
ok((await fetch(`${APP}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": "t=1,v1=errado" }, body: "{}" })).status === 400, "webhook rejeita assinatura falsa");
ok((await enviarWebhook("checkout.session.completed", { payment_status: "unpaid" })).status === 200, "Pix ainda não pago: nada liberado");
ok(!(await admin.from("avaliacoes").select("liberado").eq("id", id).single()).data.liberado, "continua bloqueado enquanto o Pix não cai");
await enviarWebhook("checkout.session.async_payment_succeeded");
await enviarWebhook("checkout.session.async_payment_succeeded"); // reentrega do Stripe
const { data: av2 } = await admin.from("avaliacoes").select("liberado, liberado_por").eq("id", id).single();
ok(av2.liberado && av2.liberado_por === "pagamento", "pagamento confirmado libera o completo");
r = await chamar(p1.cookie, `/api/relatorios/${id}`, "POST", { versao: "completo" });
ok(r.status === 200 && r.d.conteudo.plano.length === 4, `relatório completo gerado (origem: ${r.d?.origem})`);
html = await (await fetch(`${APP}/resultado/${id}`, { headers: { cookie: p1.cookie } })).text();
ok(html.includes("Seta verde") && html.includes("4w5") && !html.includes("Desbloquear por"), "página mostra o completo com asa e setas");

// 2. B2B: instituição com 1 crédito, 2 participantes
const { data: inst } = await admin.from("instituicoes").insert({ nome: "Escola Piloto", tipo: "escola", gestor_email: "gestor@teste.local", codigo_convite: "PILOTO" + Math.floor(Math.random() * 1e4), creditos: 1 }).select().single();
const conv = await fetch(`${APP}/convite/${inst.codigo_convite}`);
ok((await conv.text()).replace(/<!-- -->/g, "").includes("Escola Piloto convidou"), "página de convite");
const participantes = [];
for (let k = 0; k < 2; k++) {
  const p = await novaPessoaAnonima();
  const c = await chamar(p.cookie, "/api/avaliacoes", "POST", { pessoa: { ...pessoa, faixa: "adolescente", contexto: "empresa" }, consentimento: true, codigo: inst.codigo_convite.toLowerCase() });
  ok(c.status === 200, `B2B: participante ${k + 1} entra com o código (adolescente pela escola)`);
  await chamar(p.cookie, `/api/avaliacoes/${c.d.id}`, "PATCH", { respostas: { lik: ex.lik, par: ex.par, tb: ex.tb } });
  await chamar(p.cookie, `/api/avaliacoes/${c.d.id}/concluir`, "POST");
  participantes.push(c.d.id);
}
const { data: avs } = await admin.from("avaliacoes").select("id, liberado, liberado_por, pessoa").in("id", participantes);
const lib = avs.filter((a) => a.liberado);
ok(lib.length === 1 && lib[0].liberado_por === "credito", "1 crédito libera só 1 participante");
ok(avs.every((a) => a.pessoa.contexto === "escola"), "contexto vem da instituição");
ok((await admin.from("instituicoes").select("creditos").eq("id", inst.id).single()).data.creditos === 0, "crédito consumido");
ok((await chamar(p1.cookie, "/api/avaliacoes", "POST", { pessoa, consentimento: true, codigo: "NAOEXISTE" })).status === 400, "código inválido é recusado");

// webhook de compra de créditos
const s2 = "cs_test_cred_" + Date.now();
await admin.from("pagamentos").insert({ stripe_session_id: s2, tipo: "creditos", instituicao_id: inst.id, quantidade: 50, valor_centavos: 50 * 1990 });
{
  const corpo = JSON.stringify({ id: "evt_c", object: "event", type: "checkout.session.completed", data: { object: { id: s2, object: "checkout.session", payment_status: "paid" } } });
  await fetch(`${APP}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload: corpo, secret: env.STRIPE_WEBHOOK_SECRET }) }, body: corpo });
}
ok((await admin.from("instituicoes").select("creditos").eq("id", inst.id).single()).data.creditos === 50, "compra de 50 créditos confirmada pelo webhook");

// 3. RLS: pessoa só lê o que é dela pelo banco
const c1 = createClient(URL_SB, ANON, { auth: { persistSession: false } });
const { data: d1 } = await c1.auth.signInAnonymously();
const { data: vis } = await c1.from("avaliacoes").select("id");
ok(Array.isArray(vis) && vis.length === 0, "RLS: pessoa nova não vê avaliações de outras pessoas");
const { data: insts } = await c1.from("instituicoes").select("id");
ok(!insts?.length, "RLS: instituições não são legíveis pelo navegador");
const { error: errRpc } = await c1.rpc("adicionar_creditos", { p_inst: inst.id, p_qtd: 1000 });
ok(!!errRpc, "navegador não consegue chamar a função de créditos");
void d1;

// 4. Exclusão de conta
ok((await chamar(outro.cookie, "/api/conta", "DELETE")).status === 200, "exclusão de conta");

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
process.exit(falhas ? 1 : 0);
