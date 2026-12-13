import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/server";

export const metadata = { title: "Convite | Eneagrama" };

export default async function Convite({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase();
  const { data: inst } = await supabaseAdmin().from("instituicoes").select("nome").eq("codigo_convite", codigo).maybeSingle();
  if (!inst) return <><h1>Convite não encontrado</h1><p>Confira o link com quem enviou o convite.</p></>;
  return (
    <>
      <span className="tag">Convite</span>
      <h1>{inst.nome} convidou você para o teste de Eneagrama</h1>
      <p>São cerca de 20 minutos. Ao final, você recebe o relatório completo, com seu tipo, asa, subtipo, setas de crescimento e de estresse e um plano de desenvolvimento de 30 dias.</p>
      <p className="small mut">Seu relatório é só seu. A instituição vê apenas dados agregados do grupo, nunca o seu resultado individual.</p>
      <div className="linha"><Link className="btn" href={`/teste?codigo=${encodeURIComponent(codigo)}`}>Começar</Link></div>
    </>
  );
}
