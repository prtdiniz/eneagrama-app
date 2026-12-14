/**
 * Login próprio, sem senha:
 * - Ao começar o teste, a pessoa ganha uma sessão anônima (cookie httpOnly).
 * - Para guardar o acesso ou entrar de outro aparelho, recebe um link por e-mail (vale 30 minutos, uso único).
 * No banco ficam só os hashes sha256 dos tokens.
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { executar, linha, transacao } from "./db.ts";

export const COOKIE = "eneagrama_sessao";
const DIAS_SESSAO = 180;
const MIN_LINK = 30;

export type Usuario = { id: string; email: string | null };

const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const novoToken = () => randomBytes(32).toString("base64url");

export async function usuarioAtual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return linha<Usuario>(
    "SELECT u.id, u.email FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira_em > UTC_TIMESTAMP()",
    [hash(token)],
  );
}

/** Só em Route Handlers (precisa gravar cookie). */
export async function criarSessao(usuarioId: string) {
  const token = novoToken();
  const expira = new Date(Date.now() + DIAS_SESSAO * 864e5);
  await executar("INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)", [hash(token), usuarioId, expira]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expira,
  });
}

/** Devolve o usuário da sessão ou cria um anônimo (com cookie). Só em Route Handlers. */
export async function garantirUsuario(): Promise<Usuario> {
  const u = await usuarioAtual();
  if (u) return u;
  const id = randomUUID();
  await executar("INSERT INTO usuarios (id) VALUES (?)", [id]);
  await criarSessao(id);
  return { id, email: null };
}

export async function encerrarSessao() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) await executar("DELETE FROM sessoes WHERE token_hash = ?", [hash(token)]);
  c.delete(COOKIE);
}

export const emailValido = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);

/** Cria o link de acesso. Devolve null se o limite de envios foi atingido. */
export async function criarLinkAcesso(email: string, usuarioAnonimo: string | null, proximo: string) {
  const r = await linha<{ n: number }>(
    "SELECT COUNT(*) AS n FROM links_acesso WHERE email = ? AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 HOUR", [email]);
  if (Number(r?.n ?? 0) >= 5) return null;
  const token = novoToken();
  await executar(
    "INSERT INTO links_acesso (token_hash, email, usuario_id, proximo, expira_em) VALUES (?, ?, ?, ?, ?)",
    [hash(token), email, usuarioAnonimo, proximo.startsWith("/") ? proximo.slice(0, 200) : "/minha-conta", new Date(Date.now() + MIN_LINK * 6e4)],
  );
  return token;
}

/**
 * Usa o link: devolve o id do usuário que deve ficar logado e para onde ir.
 * Se o e-mail já tem conta e o link veio de uma sessão anônima, os testes dela passam para a conta existente.
 */
export async function consumirLinkAcesso(token: string): Promise<{ usuarioId: string; proximo: string } | null> {
  return transacao(async (c) => {
    const l = await linha<{ email: string; usuario_id: string | null; proximo: string }>(
      "SELECT email, usuario_id, proximo FROM links_acesso WHERE token_hash = ? AND usado_em IS NULL AND expira_em > UTC_TIMESTAMP() FOR UPDATE",
      [hash(token)], c);
    if (!l) return null;
    await executar("UPDATE links_acesso SET usado_em = UTC_TIMESTAMP() WHERE token_hash = ?", [hash(token)], c);
    const existente = await linha<{ id: string }>("SELECT id FROM usuarios WHERE email = ? FOR UPDATE", [l.email], c);
    let usuarioId: string;
    if (existente) {
      usuarioId = existente.id;
      if (l.usuario_id && l.usuario_id !== existente.id) {
        const anon = await linha<{ email: string | null }>("SELECT email FROM usuarios WHERE id = ?", [l.usuario_id], c);
        if (anon && anon.email === null) {
          await executar("UPDATE avaliacoes SET usuario_id = ? WHERE usuario_id = ?", [existente.id, l.usuario_id], c);
          await executar("DELETE FROM usuarios WHERE id = ?", [l.usuario_id], c);
        }
      }
    } else if (l.usuario_id && (await linha("SELECT id FROM usuarios WHERE id = ? AND email IS NULL", [l.usuario_id], c))) {
      usuarioId = l.usuario_id;
      await executar("UPDATE usuarios SET email = ? WHERE id = ?", [l.email, usuarioId], c);
    } else {
      usuarioId = randomUUID();
      await executar("INSERT INTO usuarios (id, email) VALUES (?, ?)", [usuarioId, l.email], c);
    }
    return { usuarioId, proximo: l.proximo };
  });
}

export function ehAdmin(email?: string | null) {
  const lista = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return !!email && lista.includes(email.toLowerCase());
}
