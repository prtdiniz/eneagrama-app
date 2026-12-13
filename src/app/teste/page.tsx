import { Suspense } from "react";
import Teste from "./Teste";

export const metadata = { title: "Teste | Eneagrama" };

export default function Pagina() {
  return <Suspense fallback={<p className="mut">Carregando…</p>}><Teste /></Suspense>;
}
