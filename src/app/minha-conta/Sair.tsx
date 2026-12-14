"use client";
export default function Sair() {
  return <a href="#" onClick={async (e) => { e.preventDefault(); await fetch("/api/auth/sair", { method: "POST" }); window.location.href = "/"; }}>Sair</a>;
}
