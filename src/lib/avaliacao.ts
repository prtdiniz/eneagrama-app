import { supabaseAdmin } from "./supabase/server.ts";

/** Carrega uma avaliação garantindo que pertence ao usuário. */
export async function avaliacaoDoUsuario(id: string, userId: string) {
  const { data } = await supabaseAdmin().from("avaliacoes").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  return data;
}

export const json = (dados: unknown, status = 200) => Response.json(dados, { status });
