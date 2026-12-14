import { js, linha } from "./db.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Avaliacao = { id: string; usuario_id: string; instituicao_id: string | null; pessoa: any; respostas: any; resultado: any;
  status: "em_andamento" | "desempate" | "concluida"; liberado: boolean; liberado_por: string | null; criada_em: Date };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizar(a: any): Avaliacao {
  return { ...a, pessoa: js(a.pessoa), respostas: js(a.respostas) ?? {}, resultado: js(a.resultado), liberado: !!a.liberado };
}

/** Carrega uma avaliação garantindo que pertence ao usuário. */
export async function avaliacaoDoUsuario(id: string, usuarioId: string): Promise<Avaliacao | null> {
  const a = await linha("SELECT * FROM avaliacoes WHERE id = ? AND usuario_id = ?", [id, usuarioId]);
  return a ? normalizar(a) : null;
}

export const json = (dados: unknown, status = 200) => Response.json(dados, { status });
