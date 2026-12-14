import { redirect } from "next/navigation";
import { ehAdmin, usuarioAtual } from "@/lib/auth";
import { linha, linhas } from "@/lib/db";
import Admin from "./Admin";

export const metadata = { title: "Administração | Eneagrama" };

export default async function PaginaAdmin() {
  const user = await usuarioAtual();
  if (!user?.email) redirect("/entrar?next=/admin");
  if (!ehAdmin(user.email)) return <h1>Sem acesso</h1>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const insts = await linhas<any>("SELECT id, nome, tipo, gestor_email, codigo_convite, creditos FROM instituicoes ORDER BY criada_em DESC");
  const t = await linha<{ n: number }>("SELECT COUNT(*) AS n FROM avaliacoes WHERE status = 'concluida'");
  const p = await linha<{ s: number | null }>("SELECT SUM(valor_centavos) AS s FROM pagamentos WHERE status = 'pago'");
  return <Admin instituicoes={insts} testes={Number(t?.n ?? 0)} receita={Number(p?.s ?? 0)} />;
}
