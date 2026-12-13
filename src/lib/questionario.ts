import data from "./data.json" with { type: "json" };

export type LikertItem = { id: string; b: string; t: string; a: number | "AP" | "SO" | "SX" | "INT" | "CHK"; r: boolean };
export type Par = { id: string; fa: string; ta: number; fb: string; tb: number };
export type TipoInfo = { nome: string; centro: string; ae: number; ad: number; forte: number; fraco: number };

export const LIKERT = data.likert as LikertItem[];
export const PARES = data.pares as Par[];
export const TIPOS = data.tipos as unknown as Record<string, TipoInfo>;
export const FACETAS = data.facetas as string[];
export const DESEMP = data.desemp as unknown as Record<string, string[]>;
export const RETRATOS = data.retratos as unknown as Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BASE = data.base as any;

export const nomeTipo = (n: number) => TIPOS[String(n)].nome;
export const ESCALA = ["Discordo totalmente", "Discordo", "Neutro", "Concordo", "Concordo totalmente"];
