import Link from "next/link"
import { MapPin, CreditCard, Truck, RefreshCw, ShieldCheck } from "lucide-react"
import Logo from "@/components/Logo"
import { Nuvem, Estrela } from "@/components/Enfeites"

const INSTAGRAM = "https://instagram.com/jkfashion_kids?igsh=aHRvc2pzOXY2d2Zn"
const WHATSAPP =
  "https://wa.me/551933010493?text=Olá!%20Gostaria%20de%20tirar%20dúvidas%20sobre%20os%20produtos."
const MAPA =
  "https://www.google.com/maps/place/Jk+Fashion+Kids/@-22.7107181,-47.6551293,17z/data=!3m1!4b1!4m6!3m5!1s0x94c6319a39c47125:0xca92646393e7dff6!8m2!3d-22.7107181!4d-47.6551293!16s%2Fg%2F11z9j96_v3?entry=ttu"

const COMPRAR = [
  { href: "/catalogo", rotulo: "Todos os produtos" },
  { href: "/catalogo?genero=feminino", rotulo: "Meninas" },
  { href: "/catalogo?genero=masculino", rotulo: "Meninos" },
  { href: "/catalogo?idade=0-1", rotulo: "Bebês (até 1 ano)" },
]

const CONTA = [
  { href: "/perfil", rotulo: "Minha conta e pedidos" },
  { href: "/login", rotulo: "Entrar ou criar conta" },
]

const GARANTIAS = [
  { icone: CreditCard, titulo: "Até 6x sem juros", texto: "Pix ou cartão" },
  { icone: Truck, titulo: "Enviamos para todo o Brasil", texto: "Grátis na Vila Rezende" },
  { icone: RefreshCw, titulo: "Primeira troca grátis", texto: "Em até 7 dias" },
  { icone: ShieldCheck, titulo: "Compra segura", texto: "Pagamento pela InfinitePay" },
]

export default function Rodape() {
  return (
    <footer className="relative mt-auto w-full overflow-hidden bg-[#faf7fc] text-tinta">
      {/* Garantias */}
      <div className="border-y border-linha bg-white">
        <ul className="layout-container grid grid-cols-2 gap-x-4 gap-y-5 py-6 lg:grid-cols-4">
          {GARANTIAS.map(({ icone: Icone, titulo, texto }) => (
            <li key={titulo} className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#fdf0f6] text-rosa-forte">
                <Icone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-bold">{titulo}</span>
                <span className="text-xs text-tinta-suave">{texto}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative layout-container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-12">
        <Nuvem className="absolute -right-6 bottom-4 hidden w-28 animate-flutuar-lento opacity-80 xl:block" />
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Logo tamanho="lg" />
            <Estrela className="w-6 animate-piscar-estrela" />
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-tinta-suave">
            Roupinhas cheias de cor e conforto para os pequenos brincarem à vontade. Compre online ou visite
            nossa loja em Piracicaba.
          </p>
          <div className="flex gap-2.5">
            <a
              href={INSTAGRAM}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram da JK Fashion Kids"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-linha bg-white text-rosa-forte transition hover:border-rosa hover:bg-[#fdf0f6]"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2" />
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
                <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
              </svg>
            </a>
            <a
              href={WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp da JK Fashion Kids"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-linha bg-white text-[#128c4a] transition hover:border-[#25d366] hover:bg-[#e8f8ee]"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zm0 2a7 7 0 0 1 5.9 10.8l-.3.5.6 2.1-2.2-.6-.5.3A7 7 0 1 1 12 5zm-2.3 3.2c-.2 0-.5 0-.7.4-.2.4-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.7 2.7 4.2 3.6 2 .7 2.4.6 2.9.6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.2l-.6-.3-1.4-.7c-.2-.1-.4-.1-.5.1l-.6.8c-.1.2-.3.2-.5.1-.6-.3-1.3-.5-2-1.4-.5-.6-.9-1.3-1-1.5-.1-.2 0-.4.1-.5l.4-.4c.1-.2.2-.3.3-.5v-.5c0-.2-.5-1.3-.7-1.8-.2-.4-.4-.4-.5-.4h-.5z" />
              </svg>
            </a>
          </div>
        </div>

        <nav className="lg:col-span-2" aria-label="Comprar">
          <h3 className="mb-3 text-base font-semibold">Comprar</h3>
          <ul className="space-y-2.5 text-sm text-tinta-suave">
            {COMPRAR.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-rosa-forte">
                  {l.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="lg:col-span-2" aria-label="Minha conta">
          <h3 className="mb-3 text-base font-semibold">Minha conta</h3>
          <ul className="space-y-2.5 text-sm text-tinta-suave">
            {CONTA.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-rosa-forte">
                  {l.rotulo}
                </Link>
              </li>
            ))}
            <li>
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:text-rosa-forte">
                Atendimento pelo WhatsApp
              </a>
            </li>
          </ul>
        </nav>

        <div className="lg:col-span-3">
          <h3 className="mb-3 text-base font-semibold">Nossa loja</h3>
          <p className="mb-3 text-sm leading-relaxed text-tinta-suave">
            Vila Rezende, Piracicaba - SP
          </p>
          <a href={MAPA} target="_blank" rel="noopener noreferrer" className="btn-secundario !px-4 !py-2.5 text-sm">
            <MapPin className="h-4 w-4 text-rosa-forte" aria-hidden="true" />
            Ver no mapa
          </a>
        </div>
      </div>

      <div className="border-t border-linha">
        <p className="layout-container py-5 text-center text-xs text-tinta-suave">
          © {new Date().getFullYear()} JK Fashion Kids · Moda infantil feita com carinho para os pequenos.
        </p>
      </div>
      <div className="faixa-arco-iris-animada h-1.5 w-full" aria-hidden="true" />
    </footer>
  )
}
