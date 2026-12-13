import { randomBytes } from "node:crypto";
import { ehAdmin, supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import { json } from "@/lib/avaliacao";

const novoCodigo = () => randomBytes(5).toString("base64url").toUpperCase().replace(/[^A-Z0-9]/g, "X").slice(0, 8);

/** Cria instituição (cliente B2B). */
export async function POST(req: Request) {
  const user = await usuarioAtual();
  if (!ehAdmin(user?.email)) return json({ erro: "sem acesso" }, 403);
  const b = await req.json().catch(() => ({}));
  const nome = String(b.nome ?? "").trim(), email = String(b.gestor_email ?? "").trim().toLowerCase();
  if (!nome || !email.includes("@")) return json({ erro: "Informe nome e e-mail do gestor." }, 400);
  const { data, error } = await supabaseAdmin().from("instituicoes").insert({
    nome, gestor_email: email, tipo: b.tipo === "escola" ? "escola" : "empresa",
    creditos: Math.max(0, Math.floor(Number(b.creditos) || 0)), codigo_convite: novoCodigo(),
  }).select("*").single();
  if (error) return json({ erro: error.message }, 500);
  return json(data);
}

/** Ajusta créditos manualmente (ex.: venda faturada fora do Stripe ou cortesia de piloto). */
export async function PATCH(req: Request) {
  const user = await usuarioAtual();
  if (!ehAdmin(user?.email)) return json({ erro: "sem acesso" }, 403);
  const b = await req.json().catch(() => ({}));
  const qtd = Math.floor(Number(b.adicionar));
  if (!qtd) return json({ erro: "quantidade inválida" }, 400);
  await supabaseAdmin().rpc("adicionar_creditos", { p_inst: String(b.id), p_qtd: qtd });
  return json({ ok: true });
}
