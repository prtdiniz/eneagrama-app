"use client";
import { useEffect, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Props = { id: string; completo: boolean; tipo: number; forte: number; fraco: number; asaTexto: string; subtipo: string; ordemInstintos: string;
  faixa: string; contexto: string; escForte: number; escFraco: number; confianca: string };

function useRelatorio(id: string, versao: "gratuito" | "completo", ativo: boolean) {
  const [d, setD] = useState<any>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true, tentativas = 0;
    let t: ReturnType<typeof setTimeout>;
    const pedir = async () => {
      try {
        const r = await fetch(`/api/relatorios/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ versao }) });
        if (!vivo) return;
        if (r.status === 202 && ++tentativas < 75) { t = setTimeout(pedir, 4000); return; } // até ~5 minutos
        if (!r.ok) throw new Error();
        setD((await r.json()).conteudo);
      } catch { if (vivo) setErro(true); }
    };
    pedir();
    return () => { vivo = false; clearTimeout(t); };
  }, [id, versao, ativo]);
  return { d, erro };
}

const P = ({ t }: { t?: string }) => (t ? <p>{t}</p> : null);
const Lista = ({ itens }: { itens?: string[] }) => (itens?.length ? <ul>{itens.map((x, i) => <li key={i}>{x}</li>)}</ul> : null);
const Carregando = ({ txt }: { txt: string }) => <p><span className="gira" />{txt}</p>;
const Falha = () => <div className="erro">Não foi possível carregar o relatório agora. Recarregue a página em instantes.</div>;

export default function Relatorio(p: Props) {
  const g = useRelatorio(p.id, "gratuito", true);
  const c = useRelatorio(p.id, "completo", p.completo);
  const G = g.d, C = c.d;
  return (
    <>
      {g.erro ? <Falha /> : !G ? <Carregando txt="Escrevendo seu relatório personalizado. Isso leva de 20 a 60 segundos." /> : (
        <>
          <h2>Seu perfil em uma frase</h2><P t={G.frase} />
          <h2>Seu tipo principal</h2><P t={G.tipo} />
          <h2>Grau de confiança: {p.confianca}</h2><P t={G.confianca} />
          <h2>Seu centro de inteligência</h2><P t={G.centro} />
          <h2>Seus pontos fortes</h2>
          <ol>{(G.pontos_fortes ?? []).map((f: any, i: number) => <li key={i}><b>{f.titulo}.</b> {f.exemplo}</li>)}</ol>
          <h2>Na sua vida pessoal e profissional</h2><P t={G.vida_profissional} /><P t={G.vida_pessoal} />
          <h2>Um primeiro passo</h2><P t={G.primeiro_passo} />
        </>
      )}
      {p.completo && (c.erro ? <Falha /> : !C ? <Carregando txt="Escrevendo as seções do relatório completo…" /> : (
        <>
          <h2>Seus desafios</h2>
          <ol>{(C.desafios ?? []).map((f: any, i: number) => <li key={i}><b>{f.titulo}.</b> {f.exemplo}</li>)}</ol>
          <h2>Sua asa: {p.asaTexto}</h2><P t={C.asa} />
          <h2>Seu subtipo instintivo: Tipo {p.tipo} {p.subtipo}</h2>
          <p className="mut small">Ordem dos instintos: {p.ordemInstintos}</p><P t={C.subtipo} />
          <h2>Seu perfil nos 9 tipos</h2><P t={C.perfil_nove_tipos} />
          <h2>Seu nível de integração: {p.faixa}</h2><P t={C.integracao} />
          <h2>Seta de crescimento: ponto fortalecedor no Tipo {p.forte} ({p.escForte} pontos)</h2><P t={C.crescimento?.texto} /><Lista itens={C.crescimento?.sinais} />
          <h2>Seta de estresse: ponto enfraquecedor no Tipo {p.fraco} ({p.escFraco} pontos)</h2><P t={C.estresse?.texto} /><Lista itens={C.estresse?.sinais} />
          <h2>{p.contexto === "escola" ? "Na escola" : "No trabalho"}</h2>
          {C.trabalho?.contribui && <p><b>Como você contribui:</b> {C.trabalho.contribui}</p>}
          {C.trabalho?.ambiente && <p><b>Seu ambiente ideal:</b> {C.trabalho.ambiente}</p>}
          {C.trabalho?.armadilhas && <p><b>Armadilhas:</b> {C.trabalho.armadilhas}</p>}
          {C.trabalho?.lideranca && <p><b>Liderar e ser liderado:</b> {C.trabalho.lideranca}</p>}
          <h2>Nas relações</h2><P t={C.relacoes} />
          {C.comunicacao && <p><b>Como os outros podem se comunicar com você:</b> {C.comunicacao}</p>}
          <h2>Seu plano de 30 dias</h2>
          {(C.plano ?? []).map((s: any, i: number) => (
            <div className="card" key={i}><b>Semana {s.semana}: {s.foco}</b><Lista itens={s.praticas} /><p className="small"><i>Reflexão: {s.reflexao}</i></p></div>
          ))}
        </>
      ))}
    </>
  );
}
