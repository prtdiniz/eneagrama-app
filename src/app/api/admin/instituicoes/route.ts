import { randomBytes, randomUUID } from "node:crypto";
import { ehAdmin, usuarioAtual, emailValido } from "@/lib/auth";
import { executar, linha } from "@/lib/db";
import { json } from "@/lib/avaliacao";

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoCodigo = () => Array.from(randomBytes(8), (b) => ALFABETO[b % ALFABETO.length]).join("");

/** Cria instituição (cliente B2B). */
export async function POST(req: Request) {
  const user = await usuarioAtual();
  if (!ehAdmin(user?.email)) return json({ erro: "sem acesso" }, 403);
  const b = await req.json().catch(() => ({}));
  const nome = String(b.nome ?? "").trim().slice(0, 200), email = String(b.gestor_email ?? "").trim().toLowerCase();
  if (!nome || !emailValido(email)) return json({ erro: "Informe nome e e-mail do gestor." }, 400);
  const id = randomUUID();
  await executar("INSERT INTO instituicoes (id, nome, tipo, gestor_email, codigo_convite, creditos) VALUES (?, ?, ?, ?, ?, ?)",
    [id, nome, b.tipo === "escola" ? "escola" : "empresa", email, novoCodigo(), Math.max(0, Math.floor(Number(b.creditos) || 0))]);
  return json(await linha("SELECT * FROM instituicoes WHERE id = ?", [id]));
}

/** Ajusta créditos manualmente (venda faturada fora do Stripe ou cortesia de piloto). */
export async function PATCH(req: Request) {
  const user = await usuarioAtual();
  if (!ehAdmin(user?.email)) return json({ erro: "sem acesso" }, 403);
  const b = await req.json().catch(() => ({}));
  const qtd = Math.floor(Number(b.adicionar));
  if (!qtd) return json({ erro: "quantidade inválida" }, 400);
  await executar("UPDATE instituicoes SET creditos = GREATEST(0, CAST(creditos AS SIGNED) + ?) WHERE id = ?", [qtd, String(b.id)]);
  return json({ ok: true });
}
