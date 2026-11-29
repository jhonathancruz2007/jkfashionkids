import type { Metadata, Viewport } from "next";
import { Inter, Fredoka } from "next/font/google";
import "./globals.css";
import { CarrinhoProvider } from "@/lib/carrinho-context";
import { FavoritosProvider } from "@/lib/favoritos-context";
import Header from "@/components/Header";
import Rodape from "@/components/Rodape";
import CarrinhoLateral from "@/components/CarrinhoLateral";
import VoltarAoTopo from "@/components/VoltarAoTopo";
import SomenteLoja from "@/components/SomenteLoja";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fredoka",
});

// Configuração explícita de viewport para dispositivos móveis
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: {
    default: "JK Fashion Kids | Moda infantil em Piracicaba",
    template: "%s | JK Fashion Kids",
  },
  description:
    "Roupinhas coloridas e confortáveis para bebês e crianças. Compre online e receba em casa, ou visite nossa loja em Piracicaba.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (  
    <html lang="pt-BR" className={`${inter.variable} ${fredoka.variable} antialiased h-full`}>
      <body className="flex min-h-screen flex-col overflow-x-hidden font-sans text-tinta">
        <CarrinhoProvider>
          <FavoritosProvider>
            <SomenteLoja>
              <Header />
              <CarrinhoLateral />
            </SomenteLoja>
            <main className="flex-1 w-full bg-white">
              {children}
            </main>
            <SomenteLoja>
              <VoltarAoTopo />
              <Rodape />
            </SomenteLoja>
          </FavoritosProvider>
        </CarrinhoProvider>
      </body>
    </html>
  );
}
