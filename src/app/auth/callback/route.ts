import { NextResponse } from "next/server";
import { consumirLinkAcesso, criarSessao, encerrarSessao } from "@/lib/auth";
import { SITE } from "@/lib/stripe";

/** Destino do link enviado por e-mail. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const r = token ? await consumirLinkAcesso(token) : null;
  if (!r) return NextResponse.redirect(`${SITE()}/entrar?expirado=1`);
  await encerrarSessao();
  await criarSessao(r.usuarioId);
  return NextResponse.redirect(`${SITE()}${r.proximo}`);
}
