"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";

export default function Entrar() {
  const busca = useSearchParams();
  const prox = busca.get("next") ?? "/minha-conta";
  const expirado = busca.get("expirado") === "1";
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "erro">("");
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setEstado("enviando");
    const r = await fetch("/api/auth/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, proximo: prox }) });
    setEstado(r.ok ? "ok" : "erro");
  }
  return (
    <>
      <h1>Entrar</h1>
      {expirado && <div className="aviso">Esse link expirou ou já foi usado. Peça um novo abaixo.</div>}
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
