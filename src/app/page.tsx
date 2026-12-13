import Link from "next/link";
import { diagramaSVG } from "@/lib/diagrama";
import { PRECO_B2C_CENTAVOS, FAIXAS_B2B, reais } from "@/lib/precos";

export default function Inicio() {
  const svg = diagramaSVG({ escores: { 1: 60, 2: 45, 3: 70, 4: 50, 5: 40, 6: 65, 7: 55, 8: 35, 9: 75 }, tipo: 0, completo: false });
  return (
    <>
      <div className="hero">
        <div>
          <h1>Descubra seu tipo no Eneagrama</h1>
          <p>Um teste de 15 a 20 minutos e um relatório personalizado sobre como você pensa, sente e age na vida pessoal e no trabalho ou na escola.</p>
          <div className="linha">
            <Link className="btn" href="/teste">Começar o teste grátis</Link>
            <Link className="btn sec" href="#empresas">Para empresas e escolas</Link>
          </div>
        </div>
        <div dangerouslySetInnerHTML={{ __html: svg }} />
      </div>

      <h2>Como funciona</h2>
      <ol>
        <li>Você responde 128 perguntas rápidas. Se o resultado ficar próximo entre dois tipos, aparecem 7 perguntas extras para confirmar.</li>
        <li>Você vê seu tipo, sua pontuação nos nove tipos e o seu diagrama.</li>
        <li>A inteligência artificial escreve um relatório pessoal, com exemplos do seu contexto e um primeiro passo de desenvolvimento.</li>
      </ol>

      <h2>Gratuito e completo</h2>
      <div className="precos">
        <div className="card">
          <h3>Relatório gratuito</h3>
          <div className="preco">R$ 0</div>
          <ul><li>Seu tipo principal e grau de confiança</li><li>Diagrama com a sua pontuação nos 9 tipos</li><li>Centro de inteligência e 5 pontos fortes</li><li>Vida pessoal e profissional e um primeiro passo</li></ul>
        </div>
        <div className="card">
          <h3>Relatório completo</h3>
          <div className="preco">{reais(PRECO_B2C_CENTAVOS)}</div>
          <ul><li>Asa, subtipo instintivo e nível de integração</li><li>Setas de crescimento e de estresse no seu diagrama</li><li>Trabalho ou escola, relações e comunicação</li><li>Plano de desenvolvimento de 30 dias ligado ao seu objetivo</li></ul>
          <p className="small mut">Pagamento único por Pix ou cartão.</p>
        </div>
      </div>

      <h2 id="empresas">Para empresas e escolas</h2>
      <p>Sua instituição compra créditos antecipados e convida as pessoas por um link. Cada participante recebe o relatório completo, e o gestor acompanha apenas dados agregados da equipe, sem acesso aos relatórios individuais.</p>
      <table>
        <thead><tr><th>Quantidade de relatórios</th><th>Preço por relatório</th></tr></thead>
        <tbody>{FAIXAS_B2B.map((f) => <tr key={f.min}><td>{f.min} a {f.max}</td><td>{reais(f.centavos)}</td></tr>)}</tbody>
      </table>
      <p className="small mut">Fale com a gente para montar um projeto para sua equipe ou turma.</p>

      <p className="nota">O Eneagrama descreve tendências de comportamento e motivação. Não é um diagnóstico psicológico e não deve ser usado para selecionar, promover, avaliar ou desligar pessoas.</p>
    </>
  );
}
