"use client"

import { useState, useEffect, FormEvent } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ShoppingBag, User, Menu, X, Search, Truck, CreditCard, RefreshCw, ChevronRight } from "lucide-react"
import { useCarrinho } from "@/lib/carrinho-context"
import Logo from "@/components/Logo"
import { liberarSonsNoPrimeiroToque } from "@/lib/sons"

const WHATSAPP =
  "https://wa.me/551933010493?text=Olá!%20Gostaria%20de%20tirar%20dúvidas%20sobre%20os%20produtos."

const LINKS = [
  { href: "/catalogo", rotulo: "Ver tudo" },
  { href: "/catalogo?genero=feminino", rotulo: "Meninas" },
  { href: "/catalogo?genero=masculino", rotulo: "Meninos" },
  { href: "/catalogo?idade=0-1", rotulo: "Bebês" },
  { href: "/catalogo?estacao=verao", rotulo: "Verão" },
  { href: "/catalogo?estacao=inverno", rotulo: "Inverno" },
]

const VANTAGENS = [
  { icone: CreditCard, texto: "Até 6x sem juros" },
  { icone: Truck, texto: "Entrega grátis na Vila Rezende · Piracicaba" },
  { icone: RefreshCw, texto: "Primeira troca grátis" },
]

function IconeWhatsApp({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
    </svg>
  )
}

export default function Header() {
  const { totalItens, abrirCarrinho } = useCarrinho()
  const router = useRouter()
  const pathname = usePathname()
  const [nomeExibicao, setNomeExibicao] = useState<string | null>(null)
  const [rolou, setRolou] = useState(false)
  const [menuAberto, setMenuAberto] = useState(false)
  const [buscaAberta, setBuscaAberta] = useState(false)
  const [busca, setBusca] = useState("")

  // Navegadores só liberam som depois do primeiro toque na página
  useEffect(() => {
    liberarSonsNoPrimeiroToque()
  }, [])

  useEffect(() => {
    const aoRolar = () => setRolou(window.scrollY > 12)
    aoRolar()
    window.addEventListener("scroll", aoRolar, { passive: true })

    async function buscarUsuarioLogado() {
      try {
        const res = await fetch("/api/cliente/resumo")
        if (res.ok) {
          const data = await res.json()
          const cliente = data.cliente || data.user || data
          const nomeBruto = cliente.nome || cliente.name || cliente.email || ""
          if (nomeBruto) {
            const primeiro = nomeBruto.includes("@") ? nomeBruto.split("@")[0] : nomeBruto.trim().split(" ")[0]
            setNomeExibicao(primeiro.charAt(0).toUpperCase() + primeiro.slice(1).toLowerCase())
            return
          }
        }
      } catch (e) {
        console.error("Erro ao buscar dados do cliente no Header:", e)
      }
      setNomeExibicao(null)
    }
    buscarUsuarioLogado()

    return () => window.removeEventListener("scroll", aoRolar)
  }, [])

  // Fecha menus ao trocar de página
  useEffect(() => {
    setMenuAberto(false)
    setBuscaAberta(false)
  }, [pathname])

  // Trava a rolagem do fundo com o menu aberto
  useEffect(() => {
    document.body.style.overflow = menuAberto ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [menuAberto])

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    const termo = busca.trim()
    router.push(termo ? `/catalogo?busca=${encodeURIComponent(termo)}` : "/catalogo")
    setBuscaAberta(false)
  }

  const campoBusca = (autoFocus = false) => (
    <form onSubmit={buscar} role="search" className="relative w-full">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        autoFocus={autoFocus}
        placeholder="O que você procura? Ex.: conjunto, body, vestido…"
        aria-label="Buscar produtos"
        className="h-11 w-full rounded-full border border-linha bg-[#faf7fc] pl-11 pr-4 text-sm text-tinta placeholder:text-tinta-suave/70 transition focus:border-rosa focus:bg-white focus:outline-none focus:ring-4 focus:ring-rosa/15"
      />
    </form>
  )

  return (
    <>
      {/* Faixa de vantagens */}
      <div className="bg-[#fdf0f6] text-[12px] font-semibold text-rosa-forte">
        <div className="layout-container flex h-9 items-center justify-center gap-6 overflow-hidden">
          {VANTAGENS.map(({ icone: Icone, texto }, i) => (
            <span key={texto} className={`items-center gap-1.5 whitespace-nowrap ${i === 0 ? "flex" : "hidden md:flex"}`}>
              <Icone className="h-3.5 w-3.5" aria-hidden="true" />
              {texto}
            </span>
          ))}
        </div>
      </div>

      <header
        className={`sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md transition-shadow duration-300 ${
          rolou ? "shadow-[0_6px_24px_-12px_rgba(42,35,64,0.25)]" : ""
        }`}
      >
        <div className="layout-container flex h-16 items-center gap-3 lg:h-[72px] lg:gap-8">
          {/* Menu (celular) */}
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full text-tinta hover:bg-[#faf7fc] lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link href="/" aria-label="JK Fashion Kids - página inicial" className="shrink-0 transition-transform hover:scale-[1.03]">
            <span className="lg:hidden">
              <Logo tamanho="sm" />
            </span>
            <span className="hidden lg:inline">
              <Logo tamanho="md" />
            </span>
          </Link>

          {/* Busca (computador) */}
          <div className="hidden flex-1 lg:block lg:max-w-xl">{campoBusca()}</div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setBuscaAberta((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-tinta hover:bg-[#faf7fc] lg:hidden"
              aria-label="Buscar"
              aria-expanded={buscaAberta}
            >
              <Search className="h-5 w-5" />
            </button>

            <a
              href={WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-tinta hover:bg-[#e8f8ee] hover:text-[#128c4a] md:flex"
              aria-label="Falar no WhatsApp"
            >
              <IconeWhatsApp className="h-5 w-5 text-[#25d366]" />
              <span className="hidden xl:inline">Atendimento</span>
            </a>

            <Link
              href={nomeExibicao ? "/perfil" : "/login"}
              className="flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-semibold text-tinta hover:bg-[#faf7fc] sm:px-3"
              aria-label={nomeExibicao ? `Minha conta (${nomeExibicao})` : "Entrar"}
            >
              <User className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">{nomeExibicao ? `Olá, ${nomeExibicao}` : "Entrar"}</span>
            </Link>

            <button
              type="button"
              onClick={abrirCarrinho}
              className="group relative flex h-11 items-center gap-2 rounded-full bg-tinta px-3.5 text-sm font-bold text-white transition hover:bg-[#3b3157] sm:px-4"
              aria-label={`Abrir sacola${totalItens > 0 ? ` (${totalItens} ${totalItens === 1 ? "item" : "itens"})` : ""}`}
            >
              <ShoppingBag className="h-5 w-5 group-hover:animate-balancar" aria-hidden="true" />
              <span className="hidden sm:inline">Sacola</span>
              {totalItens > 0 && (
                <span key={totalItens} className="flex h-5 min-w-5 animate-pular items-center justify-center rounded-full bg-rosa px-1 text-[11px] font-black text-tinta">
                  {totalItens}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Busca (celular) */}
        {buscaAberta && <div className="layout-container pb-3 lg:hidden">{campoBusca(true)}</div>}

        {/* Categorias (computador) */}
        <nav className="hidden border-t border-linha lg:block" aria-label="Categorias">
          <ul className="layout-container flex h-11 items-center gap-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-block rounded-full px-4 py-2 text-sm font-semibold text-tinta-suave transition hover:-translate-y-0.5 hover:bg-[#fdf0f6] hover:text-rosa-forte"
                >
                  {link.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="faixa-arco-iris-animada h-[3px] w-full" aria-hidden="true" />
      </header>

      {/* Menu lateral (celular) */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-tinta/40 backdrop-blur-[2px]"
            onClick={() => setMenuAberto(false)}
            aria-label="Fechar menu"
          />
          <nav className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-linha px-4">
              <Logo tamanho="sm" />
              <button
                type="button"
                onClick={() => setMenuAberto(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#faf7fc]"
                aria-label="Fechar menu"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="p-4">{campoBusca()}</div>

            <ul className="flex-1 overflow-y-auto px-2">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setMenuAberto(false)}
                    className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-base font-semibold text-tinta hover:bg-[#fdf0f6]"
                  >
                    {link.rotulo}
                    <ChevronRight className="h-4 w-4 text-tinta-suave" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-linha p-4">
              <Link
                href={nomeExibicao ? "/perfil" : "/login"}
                onClick={() => setMenuAberto(false)}
                className="btn-secundario w-full"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                {nomeExibicao ? "Minha conta" : "Entrar ou criar conta"}
              </Link>
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 py-3 text-sm font-bold text-white"
              >
                <IconeWhatsApp className="h-5 w-5" />
                Falar no WhatsApp
              </a>
            </div>
          </nav>
        </div>
      )}
    </>
  )
}
