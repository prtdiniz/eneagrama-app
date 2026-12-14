import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eneagrama | Autoconhecimento para pessoas, escolas e empresas",
  description: "Descubra seu tipo no Eneagrama e receba um relatório personalizado sobre como você pensa, sente e age na vida pessoal e no trabalho.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="top">
          <Link href="/" className="marca">Eneagrama</Link>
          <span className="small" style={{ opacity: 0.8 }}>Autoconhecimento para escolas e empresas</span>
          <nav>
            <Link href="/minha-conta">Minha conta</Link>
            <Link href="/instituicao">Instituições</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="rodape">
          <span>© {new Date().getFullYear()} eneagrama.nasafa.com.br</span>
          <Link href="/privacidade">Privacidade</Link>
          <Link href="/termos">Termos de uso</Link>
        </footer>
      </body>
    </html>
  );
}
