"use client";
import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";

export default function ExcluirConta() {
  const [confirmar, setConfirmar] = useState(false);
  const [estado, setEstado] = useState("");
  async function excluir() {
    setEstado("Excluindo…");
    const r = await fetch("/api/conta", { method: "DELETE" });
    if (r.ok) { await supabaseNavegador().auth.signOut(); window.location.href = "/"; } else setEstado("Não foi possível excluir agora.");
  }
  if (!confirmar) return <button className="sec" onClick={() => setConfirmar(true)}>Excluir minha conta</button>;
  return (
    <div className="erro">
      <p>Tem certeza? Essa ação não pode ser desfeita.</p>
      <div className="linha"><button onClick={excluir}>Sim, excluir tudo</button><button className="sec" onClick={() => setConfirmar(false)}>Cancelar</button></div>
      {estado && <p className="small">{estado}</p>}
    </div>
  );
}
