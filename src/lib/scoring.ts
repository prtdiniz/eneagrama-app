/**
 * Cálculo do resultado. Réplica exata das fórmulas da planilha Questionario_Eneagrama_v2.xlsx
 * (conferida em tests/scoring.test.ts com o respondente de exemplo da planilha).
 */
import { LIKERT, PARES, TIPOS, FACETAS, DESEMP, RETRATOS, BASE } from "./questionario.ts";

export const PARAMS = {
  pesoLikert: 0.5, pesoEscolha: 0.5,
  limiteDesempate: 10, // diferença 1º-2º abaixo da qual o bloco E é aplicado
  asaEquilibrada: 5,
  integAlta: 70, integModerada: 45,
  dpMinimo: 0.6, aquiescAlta: 4.3, aquiescBaixa: 1.7,
  vitoriasMax: 8,
};

export type Respostas = {
  lik: Record<string, number>;          // id do item -> 1..5
  par: Record<string, "A" | "B">;        // id do par -> A/B
  tb?: Record<string, "A" | "B">;        // índice 0..6 -> A/B
};

export type ItemDesempate = { pergunta: string; fa: string; ta: number; fb: string; tb: number };

export type Resultado = {
  escores: Record<number, number>;
  q1: number; q2: number; q3: number; gap: number;
  precisaDesempate: boolean; desempate: { itens: ItemDesempate[]; p1: number; p2: number; respondidos: number };
  tipo: number; alternativo: number; confianca: string;
  asa: number; asaEquilibrada: boolean; asaTexto: string;
  forte: number; fraco: number;
  instintos: { codigo: "AP" | "SO" | "SX"; nome: string; escore: number }[];
  integracao: number; faixa: "Alta" | "Moderada" | "Em atenção";
  centro: string; centros: Record<string, number>;
  alertas: string[];
  completoQuestionario: boolean;
};

export function itensDesempate(q1: number, q2: number): ItemDesempate[] {
  const itens: ItemDesempate[] = [];
  for (let k = 0; k < 6; k++) {
    const [a, b] = k % 2 === 0 ? [q1, q2] : [q2, q1];
    itens.push({ pergunta: `Qual frase combina mais com você? (${FACETAS[k]})`, fa: DESEMP[a][k], ta: a, fb: DESEMP[b][k], tb: b });
  }
  itens.push({ pergunta: "Qual destes retratos descreve melhor você na maior parte da vida?", fa: RETRATOS[q2], ta: q2, fb: RETRATOS[q1], tb: q1 });
  return itens;
}

const media = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

export function calcular(r: Respostas): Resultado {
  const ajust: Record<string, number> = {};
  for (const i of LIKERT) { const v = r.lik[i.id]; if (v) ajust[i.id] = i.r ? 6 - v : v; }
  const mediaDe = (f: (a: (typeof LIKERT)[number]["a"]) => boolean) =>
    media(LIKERT.filter((i) => f(i.a)).map((i) => ajust[i.id]).filter((x) => x));

  const escores: Record<number, number> = {}, chave: Record<number, number> = {};
  for (let t = 1; t <= 9; t++) {
    const a = ((mediaDe((x) => x === t) - 1) / 4) * 100;
    const vit = PARES.filter((p) => (r.par[p.id] === "A" ? p.ta : r.par[p.id] === "B" ? p.tb : 0) === t).length;
    const b = (vit / PARAMS.vitoriasMax) * 100;
    escores[t] = PARAMS.pesoLikert * a + PARAMS.pesoEscolha * b;
    chave[t] = escores[t] + b / 1000 + t / 1e6;
  }
  const ordem = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort((x, y) => chave[y] - chave[x]);
  const [q1, q2, q3] = ordem;
  const gap = escores[q1] - escores[q2];
  const precisa = gap < PARAMS.limiteDesempate;

  const itens = itensDesempate(q1, q2);
  let p1 = 0, p2 = 0, resp = 0;
  itens.forEach((it, k) => {
    const v = r.tb?.[String(k)];
    if (!v) return;
    resp++;
    const escolhido = v === "A" ? it.ta : it.tb;
    const peso = k === 6 ? 2 : 1;
    if (escolhido === q1) p1 += peso; else p2 += peso;
  });
  const tipo = precisa && resp === 7 && p2 > p1 ? q2 : q1;
  const alternativo = tipo === q1 ? q2 : q1;
  let confianca = "Alta";
  if (precisa) {
    const m = Math.max(p1, p2);
    confianca = resp < 7 ? "Pendente" : m >= 6 ? "Alta (confirmada no desempate)" : m >= 5 ? "Moderada (confirmada no desempate)" : "Baixa";
  }

  const T = TIPOS[String(tipo)];
  const sAe = escores[T.ae], sAd = escores[T.ad];
  const asa = sAe > sAd ? T.ae : T.ad;
  const asaEq = Math.abs(sAe - sAd) < PARAMS.asaEquilibrada;

  const instintos = (["AP", "SO", "SX"] as const)
    .map((c, i) => ({ codigo: c, nome: BASE.instintos[c].nome as string, escore: ((mediaDe((x) => x === c) - 1) / 4) * 100, k: (i + 1) / 1e6 }))
    .sort((a, b) => b.escore + b.k - (a.escore + a.k))
    .map(({ codigo, nome, escore }) => ({ codigo, nome, escore }));

  const integracao = ((mediaDe((x) => x === "INT") - 1) / 4) * 100;
  const faixa = integracao >= PARAMS.integAlta ? "Alta" : integracao >= PARAMS.integModerada ? "Moderada" : "Em atenção";

  const centros = {
    "Instintivo (corpo)": (escores[8] + escores[9] + escores[1]) / 3,
    "Emocional (coração)": (escores[2] + escores[3] + escores[4]) / 3,
    "Mental (cabeça)": (escores[5] + escores[6] + escores[7]) / 3,
  };

  const brutas = LIKERT.map((i) => r.lik[i.id]).filter((x) => x);
  const m = media(brutas);
  const dp = Math.sqrt(brutas.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, brutas.length - 1));
  const mTipos = media(LIKERT.filter((i) => typeof i.a === "number").map((i) => r.lik[i.id]).filter((x) => x));
  const alertas: string[] = [];
  if (r.lik.CHK1 !== 5 || r.lik.CHK2 !== 1) alertas.push("Os itens de controle de atenção não foram respondidos como pedido.");
  if (dp < PARAMS.dpMinimo) alertas.push("As respostas ficaram muito parecidas entre si.");
  if (mTipos > PARAMS.aquiescAlta) alertas.push("Houve concordância com quase todas as afirmações.");
  if (mTipos < PARAMS.aquiescBaixa) alertas.push("Houve discordância de quase todas as afirmações.");

  return {
    escores, q1, q2, q3, gap, precisaDesempate: precisa, desempate: { itens, p1, p2, respondidos: resp },
    tipo, alternativo, confianca, asa, asaEquilibrada: asaEq,
    asaTexto: asaEq ? `${tipo}w${T.ae} / ${tipo}w${T.ad} (asas equilibradas)` : `${tipo}w${asa}`,
    forte: T.forte, fraco: T.fraco, instintos, integracao, faixa, centro: T.centro, centros, alertas,
    completoQuestionario: LIKERT.every((i) => r.lik[i.id]) && PARES.every((p) => r.par[p.id]),
  };
}

/** Validação leve do formato das respostas vindas do navegador. */
export function sanitizar(x: unknown): Respostas {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const lik: Record<string, number> = {}, par: Record<string, "A" | "B">= {}, tb: Record<string, "A" | "B"> = {};
  const L = (o.lik ?? {}) as Record<string, unknown>, P = (o.par ?? {}) as Record<string, unknown>, B = (o.tb ?? {}) as Record<string, unknown>;
  for (const i of LIKERT) { const v = Number(L[i.id]); if (Number.isInteger(v) && v >= 1 && v <= 5) lik[i.id] = v; }
  for (const p of PARES) { const v = P[p.id]; if (v === "A" || v === "B") par[p.id] = v; }
  for (let k = 0; k < 7; k++) { const v = B[String(k)]; if (v === "A" || v === "B") tb[String(k)] = v; }
  return { lik, par, tb };
}
