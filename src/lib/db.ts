/** Acesso ao MySQL/MariaDB. Conexão por DATABASE_URL (mysql://usuario:senha@host:3306/banco). */
import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";

const g = globalThis as unknown as { __pool?: Pool };

export function pool(): Pool {
  if (!g.__pool) {
    g.__pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 10,
      timezone: "Z",
      charset: "utf8mb4",
      dateStrings: false,
    });
  }
  return g.__pool;
}

type Exec = Pool | PoolConnection;

export async function linhas<T = Record<string, unknown>>(sql: string, params: unknown[] = [], c: Exec = pool()): Promise<T[]> {
  const [r] = await c.query<RowDataPacket[]>(sql, params);
  return r as T[];
}
export async function linha<T = Record<string, unknown>>(sql: string, params: unknown[] = [], c: Exec = pool()): Promise<T | null> {
  return (await linhas<T>(sql, params, c))[0] ?? null;
}
export async function executar(sql: string, params: unknown[] = [], c: Exec = pool()): Promise<ResultSetHeader> {
  const [r] = await c.query<ResultSetHeader>(sql, params);
  return r;
}

export async function transacao<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await pool().getConnection();
  try {
    await c.beginTransaction();
    const r = await fn(c);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

/** No MariaDB, colunas JSON voltam como texto; no MySQL, já como objeto. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function js<T = any>(v: unknown): T {
  if (v == null) return v as T;
  if (typeof v === "string") { try { return JSON.parse(v) as T; } catch { return v as T; } }
  if (Buffer.isBuffer(v)) return JSON.parse(v.toString("utf8")) as T;
  return v as T;
}
export const jsonDb = (v: unknown) => JSON.stringify(v);
