"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { Heart, ShoppingBag, Bell, Loader2, X, CheckCircle2, Mail, AlertCircle } from "lucide-react"
import { useFavoritos } from "@/lib/favoritos-context"
import { useCarrinho } from "@/lib/carrinho-context"
import SemFoto from "@/components/SemFoto"
import { tocarSomSacola } from "@/lib/sons"
import { formatarNomeProduto, formatarPreco, imagemValida, PARCELAS_SEM_JUROS } from "@/lib/apresentacao"

export interface Produto {
  id?: string
  _id?: string
  nome?: any
  preco?: number | string
  precoPromocional?: number | string
  precoDesconto?: number | string
  precoComDesconto?: number | string
  precoOriginal?: number | string
  precoAntigo?: number | string
  desconto?: number | string
  porcentagemDesconto?: number | string
  categoria?: any
  tipo?: any
  tamanho?: any
  tamanhos?: any
  estoque?: any
  estoquePorTamanho?: any
  tamanhosEstoque?: any
  estoqueTamanhos?: any
  quantidade?: any
  qtd?: any
  genero?: any
  sexo?: any
  imagemUrl?: string
  imagem?: string
  imagens?: string[]
  fotos?: string[]
  localCard?: string
  ativo?: boolean
  cores?: any
  estoquePorCor?: any
  coresDetalhes?: any
}

function extrairTexto(val: any): string {
  if (!val) return ""
  if (typeof val === "string") return val.trim()
  if (typeof val === "number") return String(val)
  if (typeof val === "object" && val !== null) {
    const possiveisValores = [val.nome, val.name, val.titulo, val.title, val.label, val.descricao, val.text]
    for (const item of possiveisValores) {
      if (item !== undefined && item !== null) {
        const resultado = extrairTexto(item)
        if (resultado) return resultado
      }
    }
  }
  return ""
}

function extrairListaTextos(val: any): string[] {
  if (!val) return []
  if (Array.isArray(val)) {
    return val.map((item) => extrairTexto(item)).filter(Boolean)
  }
  const texto = extrairTexto(val)
  return texto ? [texto] : []
}

function getEstoqueTamanhosObj(produto: Produto) {
  let bruto = produto.estoquePorTamanho ?? produto.tamanhosEstoque ?? produto.estoqueTamanhos
  if (typeof bruto === "string") {
    try {
      bruto = JSON.parse(bruto)
    } catch {
      return {}
    }
  }
  if (Array.isArray(bruto)) {
    const obj: Record<string, number> = {}
    bruto.forEach((item) => {
      if (item && typeof item === "object") {
        const tam = item.tamanho || item.tam || item.name || item.label
        const qtd = item.quantidade ?? item.qtd ?? item.estoque ?? item.stock ?? item.qnt ?? 0
        if (tam) obj[String(tam).trim().toUpperCase()] = Number(qtd) || 0
      }
    })
    return obj
  }
  if (bruto && typeof bruto === "object") {
    const obj: Record<string, number> = {}
    Object.entries(bruto).forEach(([k, v]) => {
      if (k) {
        if (v && typeof v === "object") {
          const subQtd = (v as any).quantidade ?? (v as any).qtd ?? (v as any).estoque ?? (v as any).stock ?? 0
          obj[String(k).trim().toUpperCase()] = Number(subQtd) || 0
        } else {
          obj[String(k).trim().toUpperCase()] = Number(v) || 0
        }
      }
    })
    return obj
  }
  return {}
}

function normalizarCorTexto(valor: any): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
}

function getCoresProduto(produto: Produto): string[] {
  const bruto = produto.cores

  if (!bruto) return []

  if (Array.isArray(bruto)) {
    return bruto.map((item) => extrairTexto(item)).filter(Boolean)
  }

  if (typeof bruto === "object") {
    return Object.keys(bruto).map((item) => String(item).trim()).filter(Boolean)
  }

  const texto = extrairTexto(bruto)
  return texto ? [texto] : []
}

function getEstoquePorCorObj(produto: Produto): Record<string, any> {
  let bruto = produto.estoquePorCor

  if (typeof bruto === "string") {
    try {
      bruto = JSON.parse(bruto)
    } catch {
      return {}
    }
  }

  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {}
  return bruto as Record<string, any>
}

function obterEstoqueDaCorCard(produto: Produto, cor: string, tamanho: string): number {
  const mapa = getEstoquePorCorObj(produto)
  const chaveCor = Object.keys(mapa).find((chave) => normalizarCorTexto(chave) === normalizarCorTexto(cor))

  if (!chaveCor) return 0

  const valor = mapa[chaveCor]

  if (typeof valor === "number") return Math.max(0, Number(valor) || 0)

  if (valor && typeof valor === "object" && !Array.isArray(valor)) {
    const chaveTamanho = Object.keys(valor).find((chave) => normalizarCorTexto(chave) === normalizarCorTexto(tamanho))
    if (chaveTamanho) return Math.max(0, Number(valor[chaveTamanho]) || 0)

    // Quando não houver tamanho informado, soma todas as quantidades da cor.
    if (!tamanho) {
      return Object.values(valor as Record<string, unknown>).reduce<number>(
        (total, quantidade) => total + (Number(quantidade) || 0),
        0
      )
    }

    return 0
  }

  return 0
}

function isCorEsgotadaCard(produto: Produto, cor: string, tamanho: string) {
  const mapa = getEstoquePorCorObj(produto)
  if (Object.keys(mapa).length === 0) return false
  return obterEstoqueDaCorCard(produto, cor, tamanho) <= 0
}

function isTamanhoEsgotadoCard(produto: Produto, tam: string) {
  if (!tam) return false
  const tamClean = String(tam).trim().toUpperCase()
  const estoqueTamanhosObj = getEstoqueTamanhosObj(produto)
  const chaves = Object.keys(estoqueTamanhosObj)

  if (chaves.length > 0) {
    if (tamClean in estoqueTamanhosObj) {
      return Number(estoqueTamanhosObj[tamClean]) <= 0
    }
    return true
  }

  const estoqueGeral = Number(produto.estoque ?? produto.quantidade ?? produto.qtd ?? 1)
  return estoqueGeral <= 0
}

const temasFixosPorLocal: Record<
  string,
  { topBar: string; border: string; hoverShadow: string; priceText: string; btnBg: string; toastBorder: string }
> = {
  HOME_PROMOCOES: {
    topBar: "bg-gradient-to-r from-red-500 to-rose-600",
    border: "border-red-200 hover:border-red-400",
    hoverShadow: "hover:shadow-xl hover:shadow-red-500/10",
    priceText: "text-red-600",
    btnBg: "bg-red-600 hover:bg-red-700 text-white shadow-sm",
    toastBorder: "border-red-500",
  },
  HOME_DESTAQUE: {
    topBar: "bg-gradient-to-r from-violet-500 to-purple-600",
    border: "border-violet-200 hover:border-violet-400",
    hoverShadow: "hover:shadow-xl hover:shadow-violet-500/10",
    priceText: "text-violet-600",
    btnBg: "bg-violet-600 hover:bg-violet-700 text-white shadow-sm",
    toastBorder: "border-violet-500",
  },
  HOME_NOVIDADES: {
    topBar: "bg-gradient-to-r from-sky-400 to-cyan-600",
    border: "border-sky-200 hover:border-sky-400",
    hoverShadow: "hover:shadow-xl hover:shadow-sky-500/10",
    priceText: "text-sky-600",
    btnBg: "bg-sky-600 hover:bg-sky-700 text-white shadow-sm",
    toastBorder: "border-sky-500",
  },
  CATALOGO_APENAS: {
    topBar: "bg-gradient-to-r from-neutral-400 to-neutral-600",
    border: "border-neutral-200 hover:border-neutral-400",
    hoverShadow: "hover:shadow-xl hover:shadow-neutral-500/10",
    priceText: "text-neutral-900",
    btnBg: "bg-neutral-900 hover:bg-neutral-800 text-white shadow-sm",
    toastBorder: "border-neutral-800",
  },
}

function obterTemaFixo(produto: Produto) {
  const local = produto.localCard || "CATALOGO_APENAS"

  const precoOriginalNum = Number(produto.precoOriginal || produto.precoAntigo || produto.preco || 0)
  const precoPromocionalNum = Number(
    produto.precoPromocional ?? produto.precoDesconto ?? produto.precoComDesconto ?? 0
  )
  const temDesconto = precoPromocionalNum > 0 && precoPromocionalNum < precoOriginalNum

  if (local === "HOME_PROMOCOES" || temDesconto) {
    return temasFixosPorLocal.HOME_PROMOCOES
  }

  return temasFixosPorLocal[local] || temasFixosPorLocal.CATALOGO_APENAS
}

interface CardProdutoProps {
  produto: Produto
  isAdmin?: boolean
  onAlterarExibicaoAdmin?: (id: string, local: string) => void
  apenasDetalhes?: boolean
}

export function CardProduto({ produto, isAdmin, onAlterarExibicaoAdmin }: CardProdutoProps) {
  const favoritosCtx = (useFavoritos?.() || {}) as any
  const carrinhoCtx = (useCarrinho?.() || {}) as any

  const { toggleFavorito, isFavorito, verificarFavorito } = favoritosCtx
  const { recarregarCarrinho } = carrinhoCtx

  const idProduto = String(produto.id || produto._id || "").trim()

  const checarFavorito = isFavorito || verificarFavorito
  const estaFavoritadoNoContexto = typeof checarFavorito === "function" ? checarFavorito(idProduto) : false

  const [favoritoLocal, setFavoritoLocal] = useState<boolean>(estaFavoritadoNoContexto)
  const [carregandoFav, setCarregandoFav] = useState(false)

  useEffect(() => {
    setFavoritoLocal(estaFavoritadoNoContexto)
  }, [estaFavoritadoNoContexto])

  const tamanhosProduto = useMemo(
    () => extrairListaTextos(produto.tamanhos || produto.tamanho),
    [produto.tamanhos, produto.tamanho]
  )

  const [tamanhoSelecionado, setTamanhoSelecionado] = useState(tamanhosProduto[0] || "")
  const coresProduto = useMemo(() => getCoresProduto(produto), [produto.cores])
  const [corSelecionada, setCorSelecionada] = useState("")
  const [adicionando, setAdicionando] = useState(false)
  const [notificacao, setNotificacao] = useState<{ texto: string; tipo: "sucesso" | "alerta" | "erro" } | null>(null)

  useEffect(() => {
    if (tamanhosProduto.length > 0) {
      setTamanhoSelecionado(tamanhosProduto[0])
    } else {
      setTamanhoSelecionado("")
    }

    setCorSelecionada("")
  }, [idProduto, tamanhosProduto])

  const [modalAvisoAberto, setModalAvisoAberto] = useState(false)
  const [tipoContatoAviso, setTipoContatoAviso] = useState<"email" | "whatsapp">("whatsapp")
  const [contatoAviso, setContatoAviso] = useState("")
  const [emailPerfil, setEmailPerfil] = useState("")
  const [wppPerfil, setWppPerfil] = useState("")
  const [enviandoAviso, setEnviandoAviso] = useState(false)
  const [sucessoAviso, setSucessoAviso] = useState(false)
  const [carregandoPerfil, setCarregandoPerfil] = useState(false)
  const [erroAviso, setErroAviso] = useState("")

  const emEstoque = !isTamanhoEsgotadoCard(produto, tamanhoSelecionado)

  const precoOriginalNum = Number(produto.precoOriginal || produto.precoAntigo || produto.preco || 0)
  const precoPromocionalNum = Number(
    produto.precoPromocional ?? produto.precoDesconto ?? produto.precoComDesconto ?? 0
  )

  const temDesconto = precoPromocionalNum > 0 && precoPromocionalNum < precoOriginalNum
  const precoFinal = temDesconto ? precoPromocionalNum : precoOriginalNum

  let percentualDesconto = Number(produto.desconto || produto.porcentagemDesconto || 0)
  if (!percentualDesconto && temDesconto && precoOriginalNum > 0) {
    percentualDesconto = Math.round(((precoOriginalNum - precoPromocionalNum) / precoOriginalNum) * 100)
  }

  // Lógica para extrair a primeira e a segunda imagem
  // Imagens provisórias (placeholder) contam como "sem foto"
  const listaImagens = useMemo(() => {
    const candidatas = [
      ...(Array.isArray(produto.imagens) ? produto.imagens : []),
      ...(Array.isArray(produto.fotos) ? produto.fotos : []),
      produto.imagemUrl,
      produto.imagem,
    ]
    return [...new Set(candidatas.filter(imagemValida))]
  }, [produto])

  const imagemPrincipal = listaImagens[0] || null
  const imagemSecundaria = listaImagens[1] || null

  const nomeProduto = formatarNomeProduto(extrairTexto(produto.nome))

  const exibirNotificacao = (texto: string, tipo: "sucesso" | "alerta" | "erro" = "alerta") => {
    setNotificacao({ texto, tipo })
    setTimeout(() => {
      setNotificacao(null)
    }, 4000)
  }

  const handleFavoritar = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!idProduto || carregandoFav) return

    setCarregandoFav(true)
    const proximoEstado = !favoritoLocal

    setFavoritoLocal(proximoEstado)

    try {
      const produtoFormatado = {
        ...produto,
        id: idProduto,
        _id: idProduto,
        produtoId: idProduto,
      }

      if (typeof toggleFavorito === "function") {
        await toggleFavorito(produtoFormatado)
      }
    } catch (err) {
      console.error("Erro ao alternar favorito:", err)
      setFavoritoLocal(!proximoEstado)
      exibirNotificacao("Erro de conexão ao atualizar favoritos.", "erro")
    } finally {
      setCarregandoFav(false)
    }
  }

  const selecionarTamanho = (tam: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setTamanhoSelecionado(tam)
  }

  const executarAdicionarAoCarrinho = async () => {
    if (adicionando || !idProduto) return

    const tamanhoLimpo = extrairTexto(tamanhoSelecionado) || "Único"
    const corLimpa = extrairTexto(corSelecionada) || ""

    if (coresProduto.length > 0 && !corLimpa) {
      exibirNotificacao("Selecione uma cor antes de adicionar ao carrinho.", "alerta")
      return
    }

    if (corLimpa && isCorEsgotadaCard(produto, corLimpa, tamanhoLimpo)) {
      exibirNotificacao(`A cor ${corLimpa} não possui estoque disponível para ${tamanhoLimpo}.`, "alerta")
      return
    }

    try {
      setAdicionando(true)

      const res = await fetch("/api/cliente/carrinho", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtoId: idProduto,
          tamanho: tamanhoLimpo,
          cor: corLimpa || null,
          quantidade: 1,
        }),
      })

      if (res.status === 401) {
        window.location.href = "/login"
        return
      }

      const data = await res.json().catch(() => ({}))

      if (data.sucesso === false || data.ok === false || !res.ok) {
        exibirNotificacao(data.mensagem || data.message || "Não há estoque disponível para adicionar este item.", "alerta")
        return
      }

      const detalhesCor = corLimpa ? ` • Cor: ${corLimpa}` : ""
      const msgSucesso = `Peça (Tam. ${tamanhoLimpo}${detalhesCor}) adicionada com sucesso ao seu carrinho!`
      exibirNotificacao(msgSucesso, "sucesso")
      tocarSomSacola()

  
      if (typeof recarregarCarrinho === "function") {
        await recarregarCarrinho()
      } else {
        window.dispatchEvent(new Event("atualizarCarrinhoGlobal"))
      }
    } catch (err: any) {
      console.error("Erro ao adicionar ao carrinho:", err)
      exibirNotificacao("Não há estoque disponível para adicionar este item.", "erro")
    } finally {
      setAdicionando(false)
    }
  }

  const handleAdicionarAoCarrinho = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (coresProduto.length > 0 && !corSelecionada) {
      exibirNotificacao("Selecione uma cor antes de adicionar ao carrinho.", "alerta")
      return
    }

    void executarAdicionarAoCarrinho()
  }


  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement | null

    // Elementos interativos mantêm o próprio comportamento.
    if (alvo?.closest("button, a, input, select, textarea, label")) return

    if (idProduto) {
      window.location.href = `/produtos/${idProduto}`
    }
  }

  const abrirModalAviso = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setModalAvisoAberto(true)
    setSucessoAviso(false)
    setErroAviso("")
    setTipoContatoAviso("email")
    setContatoAviso("")
    setCarregandoPerfil(true)

    // Preenche com o e-mail de quem está logado (não exige login)
    try {
      const res = await fetch("/api/cliente/resumo")
      if (res.ok) {
        const data = await res.json()
        const usuario = data.cliente || data.user || data
        const emailUsuario = usuario?.email || data.email || ""
        const wppUsuario =
          usuario?.whatsapp ||
          usuario?.telefone ||
          usuario?.phone ||
          usuario?.celular ||
          data.whatsapp ||
          data.telefone ||
          ""

        setEmailPerfil(emailUsuario)
        setWppPerfil(wppUsuario)
        setContatoAviso(emailUsuario)
      }
    } catch (err) {
      console.error("Erro ao buscar perfil do usuário:", err)
    } finally {
      setCarregandoPerfil(false)
    }
  }

  const enviarAvisoEstoque = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contatoAviso.trim() || !idProduto) return

    try {
      setEnviandoAviso(true)
      setErroAviso("")
      const res = await fetch("/api/cliente/avise-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtoId: idProduto,
          tamanho: tamanhoSelecionado,
          cor: corSelecionada || null,
          email: contatoAviso.trim(),
          telefone: wppPerfil || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErroAviso(data.erro || "Não foi possível cadastrar o aviso. Tente novamente.")
        return
      }

      setSucessoAviso(true)
      setTimeout(() => {
        setModalAvisoAberto(false)
        setSucessoAviso(false)
      }, 3500)
    } catch (err) {
      console.error("Erro ao cadastrar aviso:", err)
      setErroAviso("Sem conexão. Tente novamente.")
    } finally {
      setEnviandoAviso(false)
    }
  }

  const totalEstoque = (() => {
    const mapa = getEstoqueTamanhosObj(produto)
    const valores = Object.values(mapa)
    if (valores.length > 0) return valores.reduce((t, q) => t + (Number(q) || 0), 0)
    return Number(produto.estoque ?? produto.quantidade ?? produto.qtd ?? 1) || 0
  })()
  const esgotadoTotal = totalEstoque <= 0
  const ultimasUnidades = !esgotadoTotal && totalEstoque <= 3
  const parcela = precoFinal / PARCELAS_SEM_JUROS
  const temOpcoes = tamanhosProduto.length > 0 || coresProduto.length > 0

  return (
    <article
      onClick={handleCardClick}
      className="group relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-[22px] border border-linha bg-white transition duration-300 hover:-translate-y-0.5 hover:border-rosa/50 hover:shadow-[0_18px_40px_-22px_rgba(109,63,192,0.45)]"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-[#faf7fc]">
        <Link href={`/produtos/${idProduto}`} className="block h-full w-full" aria-label={nomeProduto}>
          {imagemPrincipal ? (
            <>
              <img
                src={imagemPrincipal}
                alt={nomeProduto}
                loading="lazy"
                decoding="async"
                className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.04] ${
                  imagemSecundaria ? "group-hover:opacity-0" : ""
                } ${esgotadoTotal ? "opacity-55 grayscale" : ""}`}
              />
              {imagemSecundaria && (
                <img
                  src={imagemSecundaria}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-cover opacity-0 transition duration-500 group-hover:scale-[1.04] ${esgotadoTotal ? "grayscale group-hover:opacity-55" : "group-hover:opacity-100"}`}
                />
              )}
            </>
          ) : (
            <SemFoto compacto />
          )}
        </Link>

        {/* Selos */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex flex-col items-start gap-1.5">
          {temDesconto && percentualDesconto > 0 && (
            <span className="rounded-full bg-rosa-forte px-2.5 py-1 text-[11px] font-black text-white shadow-sm">
              -{percentualDesconto}%
            </span>
          )}
          {esgotadoTotal ? null : ultimasUnidades ? (
            <span className="rounded-full bg-sol px-2.5 py-1 text-[11px] font-bold text-tinta">Últimas unidades</span>
          ) : null}
        </div>

        {/* Esgotado: carimbo grande no centro da foto */}
        {esgotadoTotal && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/25">
            <span
              role="img"
              aria-label="Produto esgotado"
              className="-rotate-[10deg] rounded-2xl border-[3px] border-rosa-forte bg-white/95 px-4 py-2 text-center shadow-[0_10px_30px_-10px_rgba(216,27,96,0.6)] transition-transform duration-300 group-hover:-rotate-[4deg] group-hover:scale-105 sm:px-5"
            >
              <span className="block font-display text-xl font-bold uppercase tracking-[0.12em] text-rosa-forte sm:text-2xl">
                Esgotado
              </span>
              <span className="block text-[10px] font-semibold text-tinta-suave sm:text-[11px]">volta em breve</span>
            </span>
          </div>
        )}

        {/* Esgotado: "Avise-me" sempre visível (também no celular) */}
        {esgotadoTotal && !modalAvisoAberto && (
          <button
            type="button"
            onClick={abrirModalAviso}
            className="absolute inset-x-2 bottom-2 z-20 flex items-center justify-center gap-1.5 rounded-full bg-tinta/90 py-2 text-[11px] font-bold text-white shadow-lg backdrop-blur transition hover:bg-tinta sm:text-xs"
          >
            <Bell className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Avise-me</span>
            <span className="hidden sm:inline">Avise-me quando chegar</span>
          </button>
        )}

        {/* Favoritar */}
        <button
          type="button"
          onClick={handleFavoritar}
          disabled={carregandoFav}
          aria-label={favoritoLocal ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          aria-pressed={favoritoLocal}
          className="absolute right-2.5 top-2.5 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-110 active:scale-95 disabled:opacity-60"
        >
          {carregandoFav ? (
            <Loader2 className="h-4 w-4 animate-spin text-rosa-forte" />
          ) : (
            <Heart key={String(favoritoLocal)} className={`h-[18px] w-[18px] transition ${favoritoLocal ? "animate-pular fill-rosa-forte text-rosa-forte" : "text-tinta-suave"}`} />
          )}
        </button>

        {/* Escolha rápida (computador): aparece sobre a foto ao passar o mouse */}
        {temOpcoes && !modalAvisoAberto && !esgotadoTotal && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-none absolute inset-x-2 bottom-2 z-20 hidden translate-y-3 rounded-2xl bg-white/95 p-2.5 opacity-0 shadow-lg backdrop-blur transition duration-300 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 sm:block"
          >
            {tamanhosProduto.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tamanhosProduto.map((tam) => {
                  const selecionado = tamanhoSelecionado === tam
                  const esgotado = isTamanhoEsgotadoCard(produto, tam)
                  return (
                    <button
                      key={tam}
                      type="button"
                      disabled={esgotado}
                      onClick={(e) => selecionarTamanho(tam, e)}
                      aria-label={`Tamanho ${tam}${esgotado ? " (esgotado)" : ""}`}
                      className={`h-8 min-w-8 rounded-full border px-2 text-xs font-bold transition ${
                        selecionado
                          ? "border-tinta bg-tinta text-white"
                          : esgotado
                          ? "cursor-not-allowed border-linha text-tinta-suave/50 line-through"
                          : "border-linha bg-white text-tinta hover:border-rosa"
                      }`}
                    >
                      {tam}
                    </button>
                  )
                })}
              </div>
            )}

            {coresProduto.length > 0 && (
              <div className={`flex flex-wrap gap-1.5 ${tamanhosProduto.length > 0 ? "mt-2" : ""}`}>
                {coresProduto.map((cor) => {
                  const selecionada = normalizarCorTexto(corSelecionada) === normalizarCorTexto(cor)
                  const esgotada = isCorEsgotadaCard(produto, cor, tamanhoSelecionado)
                  return (
                    <button
                      key={cor}
                      type="button"
                      disabled={esgotada}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setCorSelecionada(cor)
                      }}
                      className={`h-8 rounded-full border px-3 text-[11px] font-bold capitalize transition ${
                        selecionada
                          ? "border-lilas-forte bg-lilas-forte text-white"
                          : esgotada
                          ? "cursor-not-allowed border-linha text-tinta-suave/50 line-through"
                          : "border-linha bg-white text-tinta hover:border-lilas"
                      }`}
                    >
                      {cor.toLowerCase()}
                    </button>
                  )
                })}
              </div>
            )}

            {emEstoque ? (
              <button
                type="button"
                disabled={adicionando}
                onClick={handleAdicionarAoCarrinho}
                className="btn-primario mt-2.5 w-full !py-2.5 !text-xs"
              >
                {adicionando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
                {adicionando ? "Adicionando…" : "Adicionar à sacola"}
              </button>
            ) : (
              <button
                type="button"
                onClick={abrirModalAviso}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-tinta py-2.5 text-xs font-bold text-white transition hover:bg-[#3b3157]"
              >
                <Bell className="h-4 w-4" />
                Avise-me quando chegar
              </button>
            )}
          </div>
        )}

        {/* Mensagem rápida */}
        {notificacao && (
          <div
            role="status"
            className={`absolute inset-x-2 top-2 z-40 flex items-start gap-2.5 rounded-2xl p-3 text-white shadow-xl ${
              notificacao.tipo === "sucesso" ? "bg-[#1f7a4d]" : notificacao.tipo === "alerta" ? "bg-[#8a5a00]" : "bg-[#a3123f]"
            }`}
          >
            {notificacao.tipo === "sucesso" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p className="flex-1 text-xs font-medium leading-snug">{notificacao.texto}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setNotificacao(null)
              }}
              className="rounded-md p-0.5 opacity-80 hover:opacity-100"
              aria-label="Fechar aviso"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Avise-me */}
        {modalAvisoAberto && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-30 flex flex-col justify-center overflow-y-auto bg-white/95 p-4 backdrop-blur"
          >
            <button
              type="button"
              onClick={() => setModalAvisoAberto(false)}
              className="absolute right-2.5 top-2.5 rounded-full p-1.5 text-tinta-suave hover:bg-[#faf7fc]"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>

            {sucessoAviso ? (
              <div className="space-y-2 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#1f7a4d]" />
                <p className="text-sm font-semibold text-tinta">Pronto! Avisamos por e-mail quando chegar.</p>
              </div>
            ) : (
              <form onSubmit={enviarAvisoEstoque} className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-tinta">
                  <Bell className="h-4 w-4 text-rosa-forte" /> Avise-me quando chegar
                </div>
                <p className="text-xs leading-snug text-tinta-suave">
                  {tamanhoSelecionado ? `Tamanho ${tamanhoSelecionado}` : "Este item"}
                  {corSelecionada ? ` · ${corSelecionada.toLowerCase()}` : ""} está esgotado. Deixe seu e-mail que
                  avisamos assim que voltar.
                </p>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" />
                  <input
                    type="email"
                    required
                    placeholder={carregandoPerfil ? "Buscando seus dados…" : "seu@email.com"}
                    value={contatoAviso}
                    onChange={(e) => setContatoAviso(e.target.value)}
                    className="h-10 w-full rounded-full border border-linha bg-[#faf7fc] pl-9 pr-3 text-sm text-tinta focus:border-rosa focus:bg-white focus:outline-none"
                  />
                </div>
                {erroAviso && <p className="text-xs font-medium text-[#a3123f]">{erroAviso}</p>}
                <button type="submit" disabled={enviandoAviso || carregandoPerfil} className="btn-primario w-full !py-2.5 !text-xs">
                  {enviandoAviso && <Loader2 className="h-4 w-4 animate-spin" />}
                  {enviandoAviso ? "Enviando…" : "Quero ser avisado"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Nome e preço */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <Link href={`/produtos/${idProduto}`}>
          <h3 className="line-clamp-2 min-h-[2.5rem] font-sans text-[13px] font-semibold leading-5 text-tinta transition group-hover:text-rosa-forte sm:text-sm">
            {nomeProduto}
          </h3>
        </Link>

        <div className="mt-auto pt-2.5">
          {temDesconto && (
            <span className="block text-xs text-tinta-suave line-through">{formatarPreco(precoOriginalNum)}</span>
          )}
          <span
            className={`block text-lg font-extrabold leading-tight ${
              esgotadoTotal ? "text-tinta-suave/60 line-through decoration-2" : temDesconto ? "text-rosa-forte" : "text-tinta"
            }`}
          >
            {formatarPreco(precoFinal)}
          </span>
          {esgotadoTotal ? (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-rosa-forte sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-rosa-forte" /> Indisponível no momento
            </span>
          ) : precoFinal > 0 && (
            <span className="block text-[11px] text-tinta-suave sm:text-xs">
              ou {PARCELAS_SEM_JUROS}x de {formatarPreco(parcela)} sem juros
            </span>
          )}
        </div>
      </div>

      {isAdmin && onAlterarExibicaoAdmin && (
        <div className="flex items-center justify-between gap-1 border-t border-linha px-3.5 py-2 text-[11px]">
          <span className="font-bold text-tinta-suave">Exibição:</span>
          <select
            value={produto.localCard || "CATALOGO_APENAS"}
            onChange={(e) => onAlterarExibicaoAdmin(idProduto, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            className="rounded-xl border border-linha bg-[#faf7fc] px-2 py-1 text-[11px] font-bold text-tinta focus:outline-none"
          >
            <option value="HOME_DESTAQUE">Destaque</option>
            <option value="HOME_NOVIDADES">Novidades</option>
            <option value="HOME_PROMOCOES">Promoções</option>
            <option value="CATALOGO_APENAS">Apenas Catálogo</option>
          </select>
        </div>
      )}
    </article>
  )
}
