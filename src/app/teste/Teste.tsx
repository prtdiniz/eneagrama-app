"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { LIKERT, PARES, ESCALA } from "@/lib/questionario";
import { supabaseNavegador } from "@/lib/supabase/client";

type Etapa = "cadastro" | "likert" | "pares" | "objetivo" | "desempate" | "enviando";
type Resp = { lik: Record<string, number>; par: Record<string, "A" | "B">; tb: Record<string, "A" | "B"> };
type ItemTb = { pergunta: string; fa: string; fb: string };
const POR_PAG_L = 8, POR_PAG_P = 6, CHAVE = "eneagrama-avaliacao";

async function api(url: string, metodo: string, corpo?: unknown) {
  const r = await fetch(url, { method: metodo, headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo.");
  return d;
}

export default function Teste() {
  const router = useRouter();
  const busca = useSearchParams();
  const [etapa, setEtapa] = useState<Etapa>("cadastro");
  const [id, setId] = useState<string | null>(null);
  const [pag, setPag] = useState(0);
  const [resp, setResp] = useState<Resp>({ lik: {}, par: {}, tb: {} });
  const [itensTb, setItensTb] = useState<ItemTb[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [retomar, setRetomar] = useState<string | null>(null);
  const [f, setF] = useState({ nome: "", tratamento: "neutro", faixa: "adulto", contexto: "empresa", papel: "", codigo: busca.get("codigo") ?? "", objetivo: "", aceite: false });
  const topo = useRef<HTMLDivElement>(null);

  useEffect(() => { try { const s = localStorage.getItem(CHAVE); if (s) setRetomar(s); } catch {} }, []);
  useEffect(() => { topo.current?.scrollIntoView(); }, [etapa, pag]);

  const salvar = (r: Resp) => id && api(`/api/avaliacoes/${id}`, "PATCH", { respostas: r }).catch(() => {});

  async function iniciar() {
    setErro(""); setOcupado(true);
    try {
      const sb = supabaseNavegador();
      const { data } = await sb.auth.getUser();
      if (!data.user) { const { error } = await sb.auth.signInAnonymously(); if (error) throw new Error("Não foi possível iniciar a sessão."); }
      const d = await api("/api/avaliacoes", "POST", {
        consentimento: f.aceite, codigo: f.codigo,
        pessoa: { nome: f.nome, tratamento: f.tratamento, faixa: f.faixa, contexto: f.contexto, papel: f.papel },
      });
      setId(d.id); try { localStorage.setItem(CHAVE, d.id); } catch {}
      setEtapa("likert"); setPag(0);
    } catch (e) { setErro((e as Error).message); } finally { setOcupado(false); }
  }

  async function continuarSalvo(aid: string) {
    setOcupado(true);
    try {
      const d = await api(`/api/avaliacoes/${aid}`, "GET");
      if (d.status === "concluida") { router.push(`/resultado/${aid}`); return; }
      const r: Resp = { lik: d.respostas?.lik ?? {}, par: d.respostas?.par ?? {}, tb: d.respostas?.tb ?? {} };
      setId(aid); setResp(r);
      const pl = LIKERT.findIndex((i) => !r.lik[i.id]);
      const pp = PARES.findIndex((p) => !r.par[p.id]);
      if (pl >= 0) { setEtapa("likert"); setPag(Math.floor(pl / POR_PAG_L)); }
      else if (pp >= 0) { setEtapa("pares"); setPag(Math.floor(pp / POR_PAG_P)); }
      else setEtapa("objetivo");
    } catch { try { localStorage.removeItem(CHAVE); } catch {} setRetomar(null); } finally { setOcupado(false); }
  }

  async function concluir(r: Resp) {
    if (!id) return;
    setEtapa("enviando"); setErro("");
    try {
      await api(`/api/avaliacoes/${id}`, "PATCH", { respostas: r, objetivo: f.objetivo });
      const d = await api(`/api/avaliacoes/${id}/concluir`, "POST");
      if (d.status === "desempate") { setItensTb(d.itens); setEtapa("desempate"); return; }
      try { localStorage.removeItem(CHAVE); } catch {}
      router.push(`/resultado/${id}`);
    } catch (e) { setErro((e as Error).message); setEtapa(itensTb.length ? "desempate" : "objetivo"); }
  }

  const total = LIKERT.length + PARES.length;
  const feitos = Object.keys(resp.lik).length + Object.keys(resp.par).length;
  const Progresso = ({ parte, de }: { parte: string; de: number }) => (
    <><p className="mut small">{parte} · página {pag + 1} de {de}</p><div className="barra"><i style={{ width: `${(feitos / total) * 100}%` }} /></div></>
  );

  return (
    <div ref={topo}>
      {erro && <div className="erro" role="alert">{erro}</div>}

      {etapa === "cadastro" && (
        <>
          {retomar && (
            <div className="card"><b>Você tem um teste em andamento.</b>
              <div className="linha"><button onClick={() => continuarSalvo(retomar)} disabled={ocupado}>Continuar de onde parei</button>
                <button className="sec" onClick={() => { try { localStorage.removeItem(CHAVE); } catch {} setRetomar(null); }}>Começar outro</button></div></div>
          )}
          <h1>Antes de começar</h1>
          <p className="mut">Esses dados servem só para adaptar o texto do seu relatório.</p>
          <form onSubmit={(e) => { e.preventDefault(); iniciar(); }}>
            <div className="grid2">
              <div><label htmlFor="nome">Primeiro nome</label><input id="nome" required maxLength={40} autoComplete="given-name" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
              <div><label htmlFor="trat">Como prefere ser tratado(a) no relatório?</label>
                <select id="trat" value={f.tratamento} onChange={(e) => setF({ ...f, tratamento: e.target.value })}><option value="neutro">Neutro</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option></select></div>
              <div><label htmlFor="faixa">Faixa etária</label>
                <select id="faixa" value={f.faixa} onChange={(e) => setF({ ...f, faixa: e.target.value })}><option value="adulto">25 anos ou mais</option><option value="jovem">18 a 24 anos</option><option value="adolescente">14 a 17 anos (somente pela escola)</option></select></div>
              <div><label htmlFor="ctx">Você faz o teste por meio de</label>
                <select id="ctx" value={f.contexto} onChange={(e) => setF({ ...f, contexto: e.target.value })}><option value="empresa">Empresa ou trabalho</option><option value="escola">Escola ou faculdade</option><option value="pessoal">Interesse pessoal</option></select></div>
              <div><label htmlFor="papel">Seu papel (cargo, série, curso…)</label><input id="papel" maxLength={80} placeholder="Ex.: analista de marketing" value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })} /></div>
              <div><label htmlFor="cod">Código da instituição (se recebeu um)</label><input id="cod" maxLength={20} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} /></div>
            </div>
            <label style={{ fontWeight: 400, display: "flex", alignItems: "flex-start" }}>
              <input type="checkbox" required checked={f.aceite} onChange={(e) => setF({ ...f, aceite: e.target.checked })} />
              <span>Li e aceito a <Link href="/privacidade" target="_blank">política de privacidade</Link> e os <Link href="/termos" target="_blank">termos de uso</Link>. Entendo que o resultado é uma ferramenta de autoconhecimento, não um diagnóstico.</span>
            </label>
            <div className="linha"><button type="submit" disabled={ocupado || !f.aceite}>{ocupado ? "Iniciando…" : "Ir para o questionário"}</button></div>
          </form>
        </>
      )}

      {etapa === "likert" && (() => {
        const n = Math.ceil(LIKERT.length / POR_PAG_L), itens = LIKERT.slice(pag * POR_PAG_L, (pag + 1) * POR_PAG_L);
        return (
          <>
            <Progresso parte="Parte 1 de 2" de={n} />
            <h2 style={{ marginTop: 0 }}>O quanto você concorda com cada frase?</h2>
            <p className="mut small">Pense em como você costuma ser na maior parte da vida, não em como gostaria de ser.</p>
            {itens.map((i) => (
              <div className="item" key={i.id} role="group" aria-label={i.t}>
                <p>{i.t}</p>
                <div className="escala">{ESCALA.map((e, k) => (
                  <button key={k} className={`opt${resp.lik[i.id] === k + 1 ? " on" : ""}`} aria-pressed={resp.lik[i.id] === k + 1}
                    onClick={() => setResp({ ...resp, lik: { ...resp.lik, [i.id]: k + 1 } })}>{e}</button>))}</div>
              </div>))}
            <div className="linha">
              <button disabled={!itens.every((i) => resp.lik[i.id])} onClick={() => { salvar(resp); if (pag + 1 < n) setPag(pag + 1); else { setPag(0); setEtapa("pares"); } }}>Continuar</button>
              {pag > 0 && <button className="sec" onClick={() => setPag(pag - 1)}>Voltar</button>}
            </div>
          </>
        );
      })()}

      {etapa === "pares" && (() => {
        const n = Math.ceil(PARES.length / POR_PAG_P), itens = PARES.slice(pag * POR_PAG_P, (pag + 1) * POR_PAG_P);
        return (
          <>
            <Progresso parte="Parte 2 de 2" de={n} />
            <h2 style={{ marginTop: 0 }}>Qual das duas frases combina mais com você?</h2>
            <p className="mut small">As duas podem ser verdade. Escolha a que pesa mais.</p>
            {itens.map((p) => (
              <div className="par" key={p.id}>{(["A", "B"] as const).map((k) => (
                <button key={k} className={`opt${resp.par[p.id] === k ? " on" : ""}`} aria-pressed={resp.par[p.id] === k}
                  onClick={() => setResp({ ...resp, par: { ...resp.par, [p.id]: k } })}>{k === "A" ? p.fa : p.fb}</button>))}</div>))}
            <div className="linha">
              <button disabled={!itens.every((p) => resp.par[p.id])} onClick={() => { salvar(resp); if (pag + 1 < n) setPag(pag + 1); else setEtapa("objetivo"); }}>Continuar</button>
              <button className="sec" onClick={() => { if (pag) setPag(pag - 1); else { setEtapa("likert"); setPag(Math.ceil(LIKERT.length / POR_PAG_L) - 1); } }}>Voltar</button>
            </div>
          </>
        );
      })()}

      {etapa === "objetivo" && (
        <>
          <h1>Última pergunta</h1>
          <label htmlFor="obj">O que você gostaria de desenvolver em você nos próximos meses? (opcional)</label>
          <textarea id="obj" maxLength={300} placeholder="Ex.: lidar melhor com feedback, organizar meu tempo, me posicionar em reuniões" value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} />
          <p className="small mut">Sua resposta orienta o plano de desenvolvimento do relatório.</p>
          <div className="linha"><button onClick={() => concluir(resp)}>Ver meu resultado</button></div>
        </>
      )}

      {etapa === "desempate" && (
        <>
          <span className="tag">7 perguntas extras</span>
          <h1>Seu resultado ficou próximo entre dois tipos</h1>
          <p>Para dar mais segurança ao resultado, responda a estas perguntas. Elas comparam diretamente as motivações dos dois perfis que apareceram mais fortes nas suas respostas.</p>
          {itensTb.map((it, k) => (
            <div key={k}><h3>{k + 1}. {it.pergunta}</h3>
              <div className="par">{(["A", "B"] as const).map((x) => (
                <button key={x} className={`opt${resp.tb[String(k)] === x ? " on" : ""}`} aria-pressed={resp.tb[String(k)] === x}
                  onClick={() => setResp({ ...resp, tb: { ...resp.tb, [String(k)]: x } })}>{x === "A" ? it.fa : it.fb}</button>))}</div></div>))}
          <div className="linha"><button disabled={Object.keys(resp.tb).length < 7} onClick={() => concluir(resp)}>Ver meu resultado</button></div>
        </>
      )}

      {etapa === "enviando" && <p><span className="gira" />Calculando seu resultado…</p>}
    </div>
  );
}
