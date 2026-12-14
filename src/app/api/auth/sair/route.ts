import { encerrarSessao } from "@/lib/auth";

export async function POST() {
  await encerrarSessao();
  return Response.json({ ok: true });
}
