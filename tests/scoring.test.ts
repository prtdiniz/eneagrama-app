import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcular } from "../src/lib/scoring.ts";

// Respostas do respondente de exemplo da planilha (exportadas de Questionario_Eneagrama_v2.xlsx)
const ex = JSON.parse(readFileSync(new URL("./exemplo_planilha.json", import.meta.url), "utf8"));

test("bate com a planilha no respondente de exemplo", () => {
  const r = calcular(ex);
  const arred = Object.fromEntries(Object.entries(r.escores).map(([k, v]) => [k, Math.round(v * 100) / 100]));
  assert.deepEqual(arred, { 1: 41.96, 2: 31.25, 3: 50.89, 4: 87.5, 5: 81.25, 6: 53.57, 7: 36.61, 8: 26.79, 9: 41.96 });
  assert.equal(r.gap, 6.25);
  assert.equal(r.precisaDesempate, true);
  assert.equal(r.desempate.p1, 7);
  assert.equal(r.tipo, 4);
  assert.equal(r.confianca, "Alta (confirmada no desempate)");
  assert.equal(r.asaTexto, "4w5");
  assert.equal(r.forte, 1);
  assert.equal(r.fraco, 2);
  assert.deepEqual(r.instintos.map((i) => i.codigo), ["SX", "AP", "SO"]);
  assert.equal(r.integracao, 62.5);
  assert.equal(r.faixa, "Moderada");
  assert.deepEqual(r.alertas, []);
});

test("desempate que favorece o 2º colocado troca o tipo", () => {
  const tb: Record<string, "A" | "B"> = {};
  const base = calcular({ ...ex, tb: {} });
  base.desempate.itens.forEach((it, k) => { tb[String(k)] = it.ta === 5 ? "A" : "B"; });
  const r = calcular({ ...ex, tb });
  assert.equal(r.tipo, 5);
  assert.equal(r.desempate.p2, 8);
  assert.equal(r.asaTexto, "5w4");
  assert.equal(r.forte, 8);
  assert.equal(r.fraco, 7);
});

test("desempate pendente mantém o 1º colocado", () => {
  const r = calcular({ ...ex, tb: {} });
  assert.equal(r.tipo, 4);
  assert.equal(r.confianca, "Pendente");
});
