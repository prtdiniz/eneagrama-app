import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import { js, linhas } from "@/lib/db";
import { nomeTipo } from "@/lib/questionario";
import { FAIXAS_B2B, reais } from "@/lib/precos";
import { SITE } from "@/lib/stripe";
import ComprarCreditos from "./ComprarCreditos";

export const metadata = { title: "Instituição | Eneagrama" };
const MINIMO_GRUPO = 5; // abaixo disso não mostramos distribuição, para proteger a identidade das pessoas

export default async function Instituicao({ searchParams }: { searchParams: Promise<{ compra?: string }> }) {
  const user = await usuarioAtual();
  if (!user?.email) redirect("/entrar?next=/instituicao");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const insts = await linhas<any>("SELECT * FROM instituicoes WHERE LOWER(gestor_email) = LOWER(?)", [user.email]);
  if (!insts?.length) return <><h1>Área da instituição</h1><p>Nenhuma instituição está ligada ao e-mail {user.email}. Fale com a gente para cadastrar sua empresa ou escola.</p></>;
  const compra = (await searchParams).compra === "1";
  return (
    <>
      {compra && <div className="card">Compra recebida. Os créditos aparecem assim que o pagamento for confirmado (Pix em segundos, boleto em até 2 dias úteis).</div>}
      {await Promise.all(insts.map(async (inst) => {
        const avs = (await linhas<{ status: string; resultado: unknown }>("SELECT status, resultado FROM avaliacoes WHERE instituicao_id = ?", [inst.id]))
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((a) => ({ status: a.status, resultado: js<any>(a.resultado) }));
        const concl = avs.filter((a) => a.status === "concluida");
        const porTipo: Record<number, number> = {}, porCentro: Record<string, number> = {};
        for (const a of concl) { porTipo[a.resultado.tipo] = (porTipo[a.resultado.tipo] ?? 0) + 1; porCentro[a.resultado.centro] = (porCentro[a.resultado.centro] ?? 0) + 1; }
        const link = `${SITE()}/convite/${inst.codigo_convite}`;
        return (
          <section key={inst.id}>
            <h1>{inst.nome}</h1>
            <div className="precos">
              <div className="card"><div className="small mut">Créditos disponíveis</div><div className="preco">{inst.creditos}</div></div>
              <div className="card"><div className="small mut">Testes iniciados</div><div className="preco">{avs.length}</div></div>
              <div className="card"><div className="small mut">Testes concluídos</div><div className="preco">{concl.length}</div></div>
            </div>
            <h2>Link de convite</h2>
            <p>Envie este link para as pessoas do grupo. Cada teste concluído usa 1 crédito e libera o relatório completo.</p>
            <div className="card"><code style={{ wordBreak: "break-all" }}>{link}</code></div>
            <p className="small mut">Código da instituição: <b>{inst.codigo_convite}</b></p>

            <h2>Perfil do grupo</h2>
            {concl.length < MINIMO_GRUPO ? <p className="mut">A distribuição aparece a partir de {MINIMO_GRUPO} testes concluídos, para proteger a identidade das pessoas.</p> : (
              <>
                <div className="card">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <div className="escore" key={n}><span>{n} · {nomeTipo(n)}</span><span className="barra"><i style={{ width: `${((porTipo[n] ?? 0) / concl.length) * 100}%`, background: "var(--navy)" }} /></span><b>{porTipo[n] ?? 0}</b></div>
                ))}</div>
                <div className="card">{Object.entries(porCentro).map(([c, q]) => <p key={c}><b>{c}:</b> {q} pessoa(s), {Math.round((q / concl.length) * 100)}%</p>)}</div>
              </>
            )}
            <p className="small mut">Os relatórios individuais pertencem a cada participante. Este painel não deve ser usado para selecionar, promover, avaliar ou desligar pessoas.</p>

            <h2>Comprar créditos</h2>
            <table><thead><tr><th>Quantidade</th><th>Preço por relatório</th></tr></thead>
              <tbody>{FAIXAS_B2B.map((f) => <tr key={f.min}><td>{f.min} a {f.max}</td><td>{reais(f.centavos)}</td></tr>)}</tbody></table>
            <ComprarCreditos instituicaoId={inst.id} faixas={FAIXAS_B2B} />
          </section>
        );
      }))}
    </>
  );
}
