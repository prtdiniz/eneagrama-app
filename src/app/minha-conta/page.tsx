import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseSessao, usuarioAtual } from "@/lib/supabase/server";
import { nomeTipo } from "@/lib/questionario";
import ExcluirConta from "./ExcluirConta";

export const metadata = { title: "Minha conta | Eneagrama" };

export default async function MinhaConta() {
  const user = await usuarioAtual();
  if (!user) redirect("/entrar?next=/minha-conta");
  const sb = await supabaseSessao();
  const { data: lista } = await sb.from("avaliacoes").select("id, status, resultado, liberado, criada_em").order("criada_em", { ascending: false });
  return (
    <>
      <h1>Meus testes</h1>
      {user.email ? <p className="mut">Conectado como {user.email}</p> : <p className="mut">Você ainda não salvou um e-mail. Faça isso na página do resultado para não perder o acesso.</p>}
      {!lista?.length && <p>Nenhum teste ainda. <Link href="/teste">Fazer o teste</Link></p>}
      {lista?.map((a) => (
        <div className="card" key={a.id}>
          <b>{new Date(a.criada_em).toLocaleDateString("pt-BR")}</b>{" · "}
          {a.status === "concluida"
            ? <>Tipo {a.resultado.tipo}: {nomeTipo(a.resultado.tipo)} · {a.liberado ? "relatório completo" : "relatório gratuito"} · <Link href={`/resultado/${a.id}`}>Abrir</Link></>
            : <>em andamento · <Link href="/teste">Continuar</Link></>}
        </div>
      ))}
      <div className="linha"><Link className="btn" href="/teste">Fazer um novo teste</Link></div>
      <h2>Seus dados</h2>
      <p className="small">Você pode excluir sua conta a qualquer momento. Isso apaga todos os seus testes e relatórios de forma definitiva.</p>
      <ExcluirConta />
    </>
  );
}
