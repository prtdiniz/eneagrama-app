import { NextResponse } from "next/server";
import { supabaseSessao } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const prox = url.searchParams.get("next") ?? "/minha-conta";
  if (code) await (await supabaseSessao()).auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(prox.startsWith("/") ? prox : "/minha-conta", url.origin));
}
