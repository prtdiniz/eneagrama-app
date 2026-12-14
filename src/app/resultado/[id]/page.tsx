import { notFound, redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import { avaliacaoDoUsuario } from "@/lib/avaliacao";
import { diagramaSVG } from "@/lib/diagrama";
import { nomeTipo } from "@/lib/questionario";
import { AVISO_USO } from "@/lib/relatorio";
import { PRECO_B2C_CENTAVOS, reais } from "@/lib/precos";
import type { Resultado } from "@/lib/scoring";
import Relatorio from "./Relatorio";
import { Desbloquear, SalvarAcesso, Imprimir } from "./Acoes";

export const metadata = { title: "Seu resultado | Eneagrama" };

export default async function PaginaResultado({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pago?: string }> }) {
  const user = await usuarioAtual();
  if (!user) redirect("/entrar?next=/minha-conta");
  const { id } = await params;
  const a = await avaliacaoDoUsuario(id, user.id);
  if (!a) notFound();
  if (a.status !== "concluida") redirect("/teste");
  const r = a.resultado as Resultado;
  const completo = !!a.liberado;
  const pagoAguardando = (await searchParams).pago === "1" && !completo;
  const svg = diagramaSVG({ escores: r.escores, tipo: r.tipo, asa: r.asa, forte: r.forte, fraco: r.fraco, completo });
  const ordem = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort((x, y) => r.escores[y] - r.escores[x]);

  return (
    <>
      <span className="tag">{completo ? "Relatório completo" : "Relatório gratuito"}</span>
      <h1>{a.pessoa.nome}, seu tipo é o {r.tipo}: {nomeTipo(r.tipo)}</h1>
      <p className="mut">
        {r.centro.replace(/ \(.*/, "")} · confiança {r.confianca.toLowerCase()}
        {completo && <> · asa {r.asaTexto} · subtipo {r.instintos[0].nome}</>}
      </p>
      {r.alertas.length > 0 && (
        <div className="aviso"><b>Atenção à qualidade das respostas.</b> {r.alertas.join(" ")} Se achar que respondeu com pressa, vale refazer o teste com calma.</div>
      )}
      <div dangerouslySetInnerHTML={{ __html: svg }} />
      <ul className="small">
        {completo && <>
          <li><b style={{ color: "#B8860B" }}>Arco dourado:</b> sua asa ({r.asaTexto}).</li>
          <li><b style={{ color: "#15803D" }}>Seta verde:</b> crescimento, rumo ao ponto fortalecedor (Tipo {r.forte}, {nomeTipo(r.forte)}).</li>
          <li><b style={{ color: "#C0262D" }}>Seta vermelha tracejada:</b> estresse, rumo ao ponto enfraquecedor (Tipo {r.fraco}, {nomeTipo(r.fraco)}).</li>
        </>}
        <li><b>Linhas e setas cinzas:</b> as linhas clássicas do Eneagrama; a seta indica o sentido do estresse, e o crescimento segue o sentido contrário.</li>
        <li><b>Anel externo:</b> os três centros e o foco de cada trio de tipos.</li>
      </ul>

      <h2>Sua pontuação em cada tipo</h2>
      <div className="card">
        {ordem.map((n) => (
          <div className="escore" key={n}>
            <span>{n} · {nomeTipo(n)}</span>
            <span className="barra"><i style={{ width: `${Math.round(r.escores[n])}%`, background: n === r.tipo ? "var(--navy)" : "#7A98BE" }} /></span>
            <b>{Math.round(r.escores[n])}</b>
          </div>
        ))}
      </div>

      <Relatorio id={a.id} completo={completo} tipo={r.tipo} forte={r.forte} fraco={r.fraco} asaTexto={r.asaTexto} subtipo={r.instintos[0].nome}
        ordemInstintos={r.instintos.map((i) => i.nome).join(" → ")} faixa={r.faixa} contexto={a.pessoa.contexto}
        escForte={Math.round(r.escores[r.forte])} escFraco={Math.round(r.escores[r.fraco])} confianca={r.confianca} />

      {!completo && (
        <div className="cadeado">
          <h2 style={{ marginTop: 0 }}>O relatório completo revela</h2>
          <ul>
            <li>Sua asa e as setas de crescimento e de estresse no seu diagrama</li>
            <li>Seu subtipo instintivo e a ordem dos seus instintos</li>
            <li>Seu nível de integração atual</li>
            <li>Como você atua no trabalho ou na escola e nas relações</li>
            <li>Um plano de desenvolvimento de 30 dias ligado ao seu objetivo</li>
          </ul>
          <Desbloquear id={a.id} preco={reais(PRECO_B2C_CENTAVOS)} aguardando={pagoAguardando} />
        </div>
      )}

      <div className="naoimprime">
        {!user.email && <SalvarAcesso proximo={`/resultado/${a.id}`} />}
        <div className="linha"><Imprimir /><a className="btn sec" href="/minha-conta">Meus testes</a></div>
      </div>
      <p className="nota">{AVISO_USO}</p>
    </>
  );
}
