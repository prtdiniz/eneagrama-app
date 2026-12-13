"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Inst = { id: string; nome: string; tipo: string; gestor_email: string; codigo_convite: string; creditos: number };
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Admin({ instituicoes, testes, receita }: { instituicoes: Inst[]; testes: number; receita: number }) {
  const router = useRouter();
  const [f, setF] = useState({ nome: "", tipo: "empresa", gestor_email: "", creditos: 10 });
  const [msg, setMsg] = useState("");
  async function chamar(metodo: string, corpo: unknown) {
    const r = await fetch("/api/admin/instituicoes", { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? "Feito." : d.erro || "Erro."); if (r.ok) router.refresh();
  }
  return (
    <>
      <h1>Administração</h1>
      <div className="precos">
        <div className="card"><div className="small mut">Testes concluídos</div><div className="preco">{testes}</div></div>
        <div className="card"><div className="small mut">Receita confirmada</div><div className="preco">{reais(receita)}</div></div>
      </div>
      <h2>Nova instituição (cliente B2B)</h2>
      <form onSubmit={(e) => { e.preventDefault(); chamar("POST", f); }}>
        <div className="grid2">
          <div><label htmlFor="n">Nome</label><input id="n" required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
          <div><label htmlFor="t">Tipo</label><select id="t" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="empresa">Empresa</option><option value="escola">Escola</option></select></div>
          <div><label htmlFor="g">E-mail do gestor</label><input id="g" type="email" required value={f.gestor_email} onChange={(e) => setF({ ...f, gestor_email: e.target.value })} /></div>
          <div><label htmlFor="c">Créditos iniciais</label><input id="c" type="number" min={0} value={f.creditos} onChange={(e) => setF({ ...f, creditos: Number(e.target.value) })} /></div>
        </div>
        <div className="linha"><button>Criar</button></div>
      </form>
      {msg && <p>{msg}</p>}
      <h2>Instituições</h2>
      <table>
        <thead><tr><th>Nome</th><th>Gestor</th><th>Código</th><th>Créditos</th><th></th></tr></thead>
        <tbody>{instituicoes.map((i) => (
          <tr key={i.id}><td>{i.nome}</td><td>{i.gestor_email}</td><td>{i.codigo_convite}</td><td>{i.creditos}</td>
            <td><button className="sec" onClick={() => { const q = Number(prompt("Quantos créditos adicionar?") ?? 0); if (q) chamar("PATCH", { id: i.id, adicionar: q }); }}>+ créditos</button></td></tr>
        ))}</tbody>
      </table>
    </>
  );
}
