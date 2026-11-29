"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Sparkles,
  Baby,
  Sun,
  Snowflake,
  Heart,
  Star,
} from "lucide-react"
import { CardProduto, Produto } from "@/components/CartaoProduto"
import { imagemValida } from "@/lib/apresentacao"
import { Nuvem, Estrela, Brilho, Balao, Coracao, Revelar } from "@/components/Enfeites"

const MAPA =
  "https://www.google.com/maps/place/Jk+Fashion+Kids/@-22.7107181,-47.6551293,17z/data=!3m1!4b1!4m6!3m5!1s0x94c6319a39c47125:0xca92646393e7dff6!8m2!3d-22.7107181!4d-47.6551293!16s%2Fg%2F11z9j96_v3?entry=ttu"
const WHATSAPP =
  "https://wa.me/551933010493?text=Olá!%20Gostaria%20de%20tirar%20dúvidas%20sobre%20os%20produtos."

// Fotos do banner que existem em /public
const FOTOS_BANNER = ["/Principal.webp"]

const CATEGORIAS = [
  { href: "/catalogo?genero=feminino", rotulo: "Meninas", icone: Heart, fundo: "bg-[#fde4ee]", cor: "text-rosa-forte" },
  { href: "/catalogo?genero=masculino", rotulo: "Meninos", icone: Star, fundo: "bg-[#dff3fd]", cor: "text-ceu-forte" },
  { href: "/catalogo?idade=0-1", rotulo: "Bebês", icone: Baby, fundo: "bg-[#ede5f8]", cor: "text-lilas-forte" },
  { href: "/catalogo?estacao=verao", rotulo: "Verão", icone: Sun, fundo: "bg-[#fff4cc]", cor: "text-[#9a6b00]" },
  { href: "/catalogo?estacao=inverno", rotulo: "Inverno", icone: Snowflake, fundo: "bg-[#e3f4e4]", cor: "text-[#2e7d32]" },
]

const IDADES = [
  { href: "/catalogo?idade=0-1", rotulo: "até 1 ano" },
  { href: "/catalogo?idade=1-2", rotulo: "1 a 2 anos" },
  { href: "/catalogo?idade=3-5", rotulo: "3 a 5 anos" },
  { href: "/catalogo?idade=6-8", rotulo: "6 a 8 anos" },
  { href: "/catalogo?idade=9-plus", rotulo: "9 anos ou mais" },
]

function TimerFimDoMes() {
  const [tempo, setTempo] = useState<{ d: number; h: number; m: number } | null>(null)

  useEffect(() => {
    function calcular() {
      const agora = new Date()
      const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0, 23, 59, 59)
      const dif = Math.max(0, fim.getTime() - agora.getTime())
      setTempo({
        d: Math.floor(dif / 86400000),
        h: Math.floor((dif / 3600000) % 24),
        m: Math.floor((dif / 60000) % 60),
      })
    }
    calcular()
    const intervalo = setInterval(calcular, 30000)
    return () => clearInterval(intervalo)
  }, [])

  if (!tempo) return null
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#fff4cc] px-3.5 py-2 text-xs font-bold text-[#7a5300]">
      <Clock className="h-4 w-4" aria-hidden="true" />
      Termina em {tempo.d}d {String(tempo.h).padStart(2, "0")}h {String(tempo.m).padStart(2, "0")}min
    </span>
  )
}

function Banner() {
  const [atual, setAtual] = useState(0)
  const total = FOTOS_BANNER.length

  useEffect(() => {
    if (total <= 1) return
    const i = setInterval(() => setAtual((p) => (p + 1) % total), 6000)
    return () => clearInterval(i)
  }, [total])

  return (
    <section className="relative w-full overflow-hidden bg-[#fdf6fa]" aria-label="Boas-vindas">
      {/* Enfeites flutuando */}
      <Nuvem className="absolute -left-6 top-8 w-28 animate-flutuar-lento opacity-90 md:left-4 md:w-36" />
      <Nuvem className="absolute right-[42%] top-4 hidden w-24 animate-flutuar opacity-80 md:block" style={{ animationDelay: "1.5s" }} />
      <Estrela className="absolute left-[46%] top-10 hidden w-6 animate-piscar-estrela md:block" />
      <Estrela className="absolute bottom-10 left-[38%] hidden w-4 animate-piscar-estrela md:block" cor="#81d4fa" style={{ animationDelay: "1s" }} />
      <Brilho className="absolute left-6 bottom-12 hidden w-5 animate-piscar-estrela md:block" cor="#b39ddb" style={{ animationDelay: "0.6s" }} />
      <div className="layout-container grid items-center gap-6 py-6 md:grid-cols-[1.05fr_1fr] md:gap-10 md:py-12 lg:py-16">
        {/* Texto */}
        <div className="order-2 space-y-5 md:order-1 animate-surgir">
          <span className="selo bg-white text-rosa-forte shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#e0a800]" aria-hidden="true" />
            Moda infantil em Piracicaba
          </span>
          <h1 className="text-[2.1rem] font-bold leading-[1.08] text-tinta sm:text-5xl lg:text-6xl">
            Roupinhas cheias de cor para{" "}
            <span className="bg-gradient-to-r from-rosa-forte via-lilas-forte to-ceu-forte bg-clip-text text-transparent">
              brincar à vontade
            </span>
            <Coracao className="ml-2 inline-block w-7 animate-flutuar align-middle sm:w-9" />
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-tinta-suave lg:text-lg">
            Conjuntos, bodies e vestidos macios e resistentes para bebês e crianças. Compre online e receba em
            casa, ou retire na nossa loja.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/catalogo" className="btn-primario px-7 py-3.5 text-base">
              Ver produtos
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <a href={MAPA} target="_blank" rel="noopener noreferrer" className="btn-secundario px-6 py-3.5 text-base">
              <MapPin className="h-5 w-5 text-rosa-forte" aria-hidden="true" />
              Visitar a loja
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm font-medium text-tinta-suave">
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rosa" /> Até 6x sem juros
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ceu" /> Enviamos para todo o Brasil
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sol" /> Primeira troca grátis
            </li>
          </ul>
        </div>

        {/* Foto */}
        <div className="relative order-1 md:order-2">
          <div className="absolute -left-3 -top-3 hidden h-24 w-24 rounded-full bg-sol/60 blur-xl md:block" aria-hidden="true" />
          <Balao className="absolute -right-3 -top-10 z-10 w-10 animate-balao md:-right-8 md:w-14" cor="#f48fb1" />
          <Balao className="absolute -right-1 -top-2 z-10 hidden w-10 animate-balao md:block md:right-2" cor="#81d4fa" style={{ animationDelay: "1.2s" }} />
          <Balao className="absolute -left-4 bottom-6 z-10 hidden w-11 animate-balao lg:block" cor="#ffd54f" style={{ animationDelay: "2.4s" }} />
          <div className="absolute -bottom-4 -right-2 hidden h-28 w-28 rounded-full bg-ceu/60 blur-xl md:block" aria-hidden="true" />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-[0_24px_60px_-28px_rgba(109,63,192,0.5)] md:aspect-[5/4]">
            {FOTOS_BANNER.map((src, i) => (
              <Image
                key={src}
                src={src}
                alt="Loja JK Fashion Kids"
                fill
                priority={i === 0}
                sizes="(min-width: 768px) 50vw, 100vw"
                className={`object-cover transition-opacity duration-700 ${i === atual ? "opacity-100" : "opacity-0"}`}
              />
            ))}
          </div>
          {total > 1 && (
            <div className="mt-3 flex justify-center gap-2">
              {FOTOS_BANNER.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setAtual(i)}
                  aria-label={`Ver foto ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === atual ? "w-6 bg-rosa-forte" : "w-2 bg-linha"}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Vitrine({
  titulo,
  selo,
  seloClasse,
  extra,
  produtos,
  ehAdmin,
  aoAlterarExibicao,
}: {
  titulo: string
  selo: string
  seloClasse: string
  extra?: React.ReactNode
  produtos: Produto[]
  ehAdmin: boolean
  aoAlterarExibicao: (id: string | number, local: string | boolean) => void
}) {
  const trilho = useRef<HTMLDivElement>(null)
  const rolar = (sentido: 1 | -1) => {
    const el = trilho.current
    if (el) el.scrollBy({ left: sentido * el.clientWidth * 0.85, behavior: "smooth" })
  }

  return (
    <section className="layout-container py-8 md:py-12" aria-label={titulo}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className={`selo ${seloClasse}`}>{selo}</span>
          <h2 className="mt-2 flex items-center gap-2 text-2xl font-bold text-tinta md:text-3xl">
            {titulo}
            <Estrela className="w-5 animate-piscar-estrela md:w-6" />
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {extra}
          <div className="hidden gap-2 md:flex">
            <button
              type="button"
              onClick={() => rolar(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-linha bg-white hover:border-rosa hover:text-rosa-forte"
              aria-label={`Voltar em ${titulo}`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => rolar(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-linha bg-white hover:border-rosa hover:text-rosa-forte"
              aria-label={`Avançar em ${titulo}`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <Link href="/catalogo" className="text-sm font-bold text-rosa-forte hover:underline">
            Ver tudo
          </Link>
        </div>
      </div>

      <div
        ref={trilho}
        className="sem-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 md:mx-0 md:gap-5 md:px-0"
      >
        {produtos.map((produto, i) => (
          <Revelar
            key={produto.id}
            atraso={Math.min(i, 5) * 90}
            className="w-[calc(50%-0.4rem)] flex-none snap-start sm:w-[calc(33.333%-0.6rem)] lg:w-[calc(25%-0.95rem)]"
          >
            <CardProduto produto={produto} isAdmin={ehAdmin} onAlterarExibicaoAdmin={aoAlterarExibicao} />
          </Revelar>
        ))}
      </div>
    </section>
  )
}

function CarregandoVitrine() {
  return (
    <div className="layout-container py-10" aria-label="Carregando produtos">
      <div className="mb-5 h-8 w-56 animate-pulse rounded-full bg-[#f3eef8]" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`overflow-hidden rounded-[22px] border border-linha ${i > 1 ? "hidden sm:block" : ""} ${i > 2 ? "sm:hidden lg:block" : ""}`}>
            <div className="aspect-[4/5] animate-pulse bg-[#f6f1fa]" />
            <div className="space-y-2 p-4">
              <div className="h-3 w-4/5 animate-pulse rounded bg-[#f3eef8]" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-[#f3eef8]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function HomePage() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [ehAdmin, setEhAdmin] = useState(false)

  useEffect(() => {
    let ativo = true

    // Usa a última lista conhecida imediatamente e atualiza em segundo plano.
    try {
      const cache = sessionStorage.getItem("jkfashion_products")
      if (cache) {
        const lista = JSON.parse(cache)
        if (Array.isArray(lista) && lista.length > 0) {
          setProdutos(lista)
          setCarregando(false)
        }
      }
    } catch {
      // Cache inválido: segue para a API.
    }

    async function carregarDados() {
      try {
        const [resProdutos, resPerfil] = await Promise.all([fetch("/api/produtos"), fetch("/api/cliente/resumo")])

        if (resProdutos.ok) {
          const data = await resProdutos.json()
          const lista = data.produtos || data
          if (Array.isArray(lista)) {
            if (ativo) setProdutos(lista)
            try {
              sessionStorage.setItem("jkfashion_products", JSON.stringify(lista))
            } catch {
              // O cache é só um acelerador.
            }
          }
        }

        if (resPerfil.ok) {
          const perfil = await resPerfil.json()
          const usuario = perfil.cliente || perfil.user || perfil
          if (ativo && (usuario?.role === "ADMIN" || usuario?.role === "admin" || usuario?.ehAdmin)) {
            setEhAdmin(true)
          }
        }
      } catch (e) {
        console.error("Erro ao carregar dados da Home:", e)
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    void carregarDados()
    return () => {
      ativo = false
    }
  }, [])

  const handleAlterarExibicaoAdmin = async (id: string | number, localOuVisivel: string | boolean) => {
    const novoLocal =
      typeof localOuVisivel === "boolean" ? (localOuVisivel ? "HOME_DESTAQUE" : "CATALOGO_APENAS") : localOuVisivel

    setProdutos((prev) => prev.map((p) => (p.id === id ? { ...p, localCard: novoLocal } : p)))

    try {
      await fetch(`/api/admin/produtos/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ localCard: novoLocal }),
      })
    } catch (error) {
      console.error("Erro ao salvar localização do produto:", error)
    }
  }

  const ativos = produtos.filter((p) => p.ativo !== false)
  const destaques = ativos.filter((p) => p.localCard === "HOME_DESTAQUE")
  const novidades = ativos.filter((p) => p.localCard === "HOME_NOVIDADES")
  const promocoes = ativos.filter((p) => p.localCard === "HOME_PROMOCOES")
  const semLocal = produtos.filter((p) => !["HOME_DESTAQUE", "HOME_NOVIDADES", "HOME_PROMOCOES"].includes(p.localCard || ""))
  // Se nada estiver marcado para a home, mostra produtos com foto do catálogo
  const sugeridos =
    destaques.length + novidades.length + promocoes.length === 0
      ? ativos.filter((p) => imagemValida(p.imagemUrl || p.imagem)).slice(0, 12)
      : []

  return (
    <div className="w-full bg-white text-tinta">
      <Banner />

      {/* Categorias */}
      <section className="layout-container pt-8 md:pt-12" aria-label="Categorias">
        <h2 className="mb-4 text-xl font-bold md:text-2xl">Compre por categoria</h2>
        <div className="sem-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-5 md:gap-4 md:px-0">
          {CATEGORIAS.map(({ href, rotulo, icone: Icone, fundo, cor }, i) => (
            <Revelar key={href} atraso={i * 80} className="flex-none md:flex-auto">
            <Link
              href={href}
              className={`group flex h-full min-w-[118px] flex-col items-center gap-2.5 rounded-3xl ${fundo} px-4 py-5 transition hover:-translate-y-0.5 hover:shadow-md md:min-w-0 md:py-7`}
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-110 ${cor}`}>
                <Icone className="h-6 w-6 group-hover:animate-balancar" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-semibold text-tinta">{rotulo}</span>
            </Link>
            </Revelar>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-tinta-suave">Por idade:</span>
          {IDADES.map((idade) => (
            <Link
              key={idade.href}
              href={idade.href}
              className="rounded-full border border-linha bg-white px-4 py-2 text-sm font-semibold text-tinta transition hover:border-rosa hover:bg-[#fdf0f6] hover:text-rosa-forte"
            >
              {idade.rotulo}
            </Link>
          ))}
        </div>
      </section>

      {/* Vitrines */}
      {carregando && produtos.length === 0 ? (
        <CarregandoVitrine />
      ) : (
        <>
          {destaques.length > 0 && (
            <Vitrine
              titulo="Destaques da semana"
              selo="Os queridinhos"
              seloClasse="bg-[#ede5f8] text-lilas-forte"
              produtos={destaques}
              ehAdmin={ehAdmin}
              aoAlterarExibicao={handleAlterarExibicaoAdmin}
            />
          )}
          {novidades.length > 0 && (
            <Vitrine
              titulo="Novidades"
              selo="Acabaram de chegar"
              seloClasse="bg-[#dff3fd] text-ceu-forte"
              produtos={novidades}
              ehAdmin={ehAdmin}
              aoAlterarExibicao={handleAlterarExibicaoAdmin}
            />
          )}
          {promocoes.length > 0 && (
            <Vitrine
              titulo="Promoções do mês"
              selo="Ofertas"
              seloClasse="bg-[#fde4ee] text-rosa-forte"
              extra={<TimerFimDoMes />}
              produtos={promocoes}
              ehAdmin={ehAdmin}
              aoAlterarExibicao={handleAlterarExibicaoAdmin}
            />
          )}
          {sugeridos.length > 0 && (
            <Vitrine
              titulo="Escolhidos para você"
              selo="Da nossa vitrine"
              seloClasse="bg-[#ede5f8] text-lilas-forte"
              produtos={sugeridos}
              ehAdmin={ehAdmin}
              aoAlterarExibicao={handleAlterarExibicaoAdmin}
            />
          )}
          {ehAdmin && semLocal.length > 0 && (
            <div className="bg-[#faf7fc]">
              <Vitrine
                titulo="Só no catálogo (visível para o admin)"
                selo="Painel do administrador"
                seloClasse="bg-white text-tinta-suave"
                produtos={semLocal}
                ehAdmin={ehAdmin}
                aoAlterarExibicao={handleAlterarExibicaoAdmin}
              />
            </div>
          )}
        </>
      )}

      {/* Loja física + atendimento */}
      <section className="layout-container pb-14 pt-6 md:pb-20" aria-label="Nossa loja">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#fde4ee] via-[#ede5f8] to-[#dff3fd] p-7 md:p-12">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sol/50 blur-2xl" aria-hidden="true" />
          <Balao className="absolute right-6 top-4 hidden w-10 animate-balao md:block" cor="#b39ddb" />
          <Nuvem className="absolute -bottom-4 left-1/3 hidden w-28 animate-flutuar-lento opacity-70 md:block" />
          <div className="relative grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
            <div className="space-y-3">
              <h2 className="text-2xl font-bold text-tinta md:text-4xl">Ficou com dúvida no tamanho?</h2>
              <p className="max-w-xl text-base leading-relaxed text-tinta-suave">
                Chama a gente no WhatsApp que ajudamos a escolher. Se preferir, venha conhecer a loja na Vila
                Rezende, em Piracicaba, e experimentar com calma.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row md:justify-end">
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1fa855] px-6 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-[#178a45]"
              >
                Falar no WhatsApp
              </a>
              <a href={MAPA} target="_blank" rel="noopener noreferrer" className="btn-secundario px-6 py-3.5 text-base">
                <MapPin className="h-5 w-5 text-rosa-forte" aria-hidden="true" />
                Como chegar
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
