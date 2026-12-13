import { redirect } from "next/navigation";
import { ehAdmin, supabaseAdmin, usuarioAtual } from "@/lib/supabase/server";
import Admin from "./Admin";

export const metadata = { title: "Administração | Eneagrama" };

export default async function PaginaAdmin() {
  const user = await usuarioAtual();
  if (!user?.email) redirect("/entrar?next=/admin");
  if (!ehAdmin(user.email)) return <h1>Sem acesso</h1>;
  const db = supabaseAdmin();
  const { data: insts } = await db.from("instituicoes").select("*").order("criada_em", { ascending: false });
  const { count: total } = await db.from("avaliacoes").select("id", { count: "exact", head: true }).eq("status", "concluida");
  const { data: pagos } = await db.from("pagamentos").select("valor_centavos").eq("status", "pago");
  const receita = (pagos ?? []).reduce((s, p) => s + p.valor_centavos, 0);
  return <Admin instituicoes={insts ?? []} testes={total ?? 0} receita={receita} />;
}
