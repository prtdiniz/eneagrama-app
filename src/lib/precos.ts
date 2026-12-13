/** Preços. Valores em centavos de real. Ajuste aqui. */
export const PRECO_B2C_CENTAVOS = 2990; // R$ 29,90 (decidido em 13/12/2026)

/**
 * Faixas B2B por volume (compra antecipada de créditos; 1 crédito = 1 relatório completo).
 * VALORES DE EXEMPLO: confirmar com o Paulo antes de vender.
 */
export const FAIXAS_B2B = [
  { min: 10, max: 49, centavos: 2490 },
  { min: 50, max: 199, centavos: 1990 },
  { min: 200, max: 499, centavos: 1690 },
  { min: 500, max: 5000, centavos: 1390 },
];

export function precoUnitarioB2B(qtd: number): number | null {
  const f = FAIXAS_B2B.find((x) => qtd >= x.min && qtd <= x.max);
  return f ? f.centavos : null;
}

export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
