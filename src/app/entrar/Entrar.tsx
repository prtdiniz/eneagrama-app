"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

export default function Entrar() {
  const prox = useSearchParams().get("next") ?? "/minha-conta";
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "erro">("");
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setEstado("enviando");
    const { error } = await supabaseNavegador().auth.signInWithOtp({
      email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(prox)}`, shouldCreateUser: true },
    });
    setEstado(error ? "erro" : "ok");
  }
  return (
    <>
      <h1>Entrar</h1>
      <p className="mut">Enviamos um link de acesso para o seu e-mail. Não precisa de senha.</p>
      {estado === "ok" ? <div className="card">Pronto. Abra o e-mail enviado para <b>{email}</b> e clique no link.</div> : (
        <form onSubmit={enviar}>
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className="linha"><button disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Receber link de acesso"}</button></div>
          {estado === "erro" && <div className="erro">Não foi possível enviar agora. Tente de novo em alguns minutos.</div>}
        </form>
      )}
    </>
  );
}
