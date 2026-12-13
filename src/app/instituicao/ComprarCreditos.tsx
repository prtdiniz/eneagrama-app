"use client";
import { useState } from "react";

type Faixa = { min: number; max: number; centavos: number };
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ComprarCreditos({ instituicaoId, faixas }: { instituicaoId: string; faixas: Faixa[] }) {
  const [qtd, setQtd] = useState(faixas[0].min);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const faixa = faixas.find((f) => qtd >= f.min && qtd <= f.max);
  async function comprar(e: React.FormEvent) {
    e.preventDefault(); setOcupado(true); setErro("");
    const r = await fetch("/api/instituicao/creditos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instituicaoId, quantidade: qtd }) });
    const d = await r.json().catch(() => ({}));
    if (d.url) window.location.href = d.url; else { setErro(d.erro || "Não foi possível abrir o pagamento."); setOcupado(false); }
  }
  return (
    <form onSubmit={comprar}>
      <label htmlFor={`q-${instituicaoId}`}>Quantidade de créditos</label>
      <input id={`q-${instituicaoId}`} type="number" min={faixas[0].min} max={faixas[faixas.length - 1].max} value={qtd} onChange={(e) => setQtd(Number(e.target.value))} style={{ maxWidth: 200 }} />
      <p>{faixa ? <>Total: <b>{reais(faixa.centavos * qtd)}</b> ({reais(faixa.centavos)} por relatório)</> : "Quantidade fora das faixas."}</p>
      {erro && <div className="erro">{erro}</div>}
      <div className="linha"><button disabled={!faixa || ocupado}>{ocupado ? "Abrindo pagamento…" : "Comprar com Pix, boleto ou cartão"}</button></div>
    </form>
  );
}
