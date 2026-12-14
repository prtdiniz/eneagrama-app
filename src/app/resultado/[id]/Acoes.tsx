"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function Desbloquear({ id, preco, aguardando }: { id: string; preco: string; aguardando: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!aguardando) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [aguardando, router]);
  if (aguardando) return <p><span className="gira" />Confirmando seu pagamento. Com Pix isso leva alguns segundos; a página atualiza sozinha.</p>;
  async function pagar() {
    setOcupado(true); setErro("");
    const r = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avaliacaoId: id }) });
    const d = await r.json().catch(() => ({}));
    if (d.url) window.location.href = d.url; else { setErro(d.erro || "Não foi possível abrir o pagamento."); setOcupado(false); }
  }
  return (
    <>
      {erro && <div className="erro">{erro}</div>}
      <div className="linha"><button className="ouro" onClick={pagar} disabled={ocupado}>{ocupado ? "Abrindo pagamento…" : `Desbloquear por ${preco}`}</button></div>
      <p className="small mut">Pagamento único por Pix ou cartão, processado pelo Stripe.</p>
    </>
  );
}

export function SalvarAcesso({ proximo }: { proximo: string }) {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "erro">("");
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setEstado("enviando");
    const r = await fetch("/api/auth/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, proximo }) });
    setEstado(r.ok ? "ok" : "erro");
  }
  return (
    <div className="card">
      <b>Guarde o acesso ao seu resultado</b>
      <p className="small">Informe seu e-mail para voltar ao relatório depois, de qualquer aparelho.</p>
      {estado === "ok" ? <p>Enviamos um link para {email}. Clique nele para confirmar; depois é só pedir um novo link em Entrar sempre que quiser voltar.</p> : (
        <form onSubmit={enviar} className="linha" style={{ marginTop: 6 }}>
          <input type="email" required placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: "1 1 220px" }} aria-label="E-mail" />
          <button disabled={estado === "enviando"}>Salvar acesso</button>
        </form>
      )}
      {estado === "erro" && <p className="small">Não foi possível enviar agora. Tente de novo em alguns minutos.</p>}
    </div>
  );
}

export function Imprimir() {
  return <button className="sec" onClick={() => window.print()}>Salvar em PDF ou imprimir</button>;
}
