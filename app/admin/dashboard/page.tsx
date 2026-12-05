"use client"

import { useState, useEffect, useRef } from "react"
import { 
  LogOut, 
  LayoutDashboard, 
  ShoppingBag, 
  Users, 
  Settings, 
  Loader2, 
  Package, 
  UserCheck, 
  Plus, 
  Search,
  Key,
  ShieldCheck,
  Trash2,
  X,
  Image as ImageIcon,
  AlertTriangle,
  Eye,
  Pencil,
  MapPin,
  Camera,
  Upload,
  Tag,
  Baby,
  FolderPlus,
  CheckCircle,
  Menu,
  Star,
  RefreshCw,
  Palette,
  ExternalLink,
  TrendingUp,
  Truck,
  Bell,
  ImageOff,
  PackageX,
  AlertCircle,
  ChevronRight,
  Clock,
  Store,
  BellOff,
} from "lucide-react"
import Logo from "@/components/Logo"
import BotaoTema from "@/components/BotaoTema"
import {
  liberarSonsNoPrimeiroToque,
  liberarSons,
  tocarSomNovaVenda,
  piscarTituloAba,
  audioLiberado,
  aoMudarAudio,
  tocarQuandoPuder,
  notificacoesPermitidas,
  pedirPermissaoNotificacao,
  notificarSistema,
} from "@/lib/sons"
import { flushSync } from "react-dom"
import { formatarNomeProduto, imagemValida } from "@/lib/apresentacao"

interface CategoriaItem {
  id?: string
  value: string
  label: string
}

interface TamanhoItem {
  id: string
  nome: string
}

interface CorItem {
  id: string
  nome: string
}

interface Produto {
  id: string
  nome: string
  descricao: string
  preco: number
  precoPromocional?: number | null
  imagemUrl: string
  imagens?: string[]
  estoque: number
  tamanhos: string[]
  cores?: string[]
  estoquePorTamanho?: Record<string, number>
  estoquePorCor?: Record<string, number | Record<string, number>>
  coresDetalhes?: Record<string, string>
  genero?: string
  localCard?: string
  categoria?: string | { value?: string; label?: string; id?: string; nome?: string }
  categoriaId?: string
  categoriaNome?: string
  faixaEtaria?: string
  estacao?: string | null
}

interface Cliente {
  id: string
  nome: string
  email: string
  role: "CLIENTE" | "ADMIN"
  createdAt: string
}

interface ItemPedido {
  id: string
  quantidade: number
  precoUnitario: number
  tamanho?: string
  cor?: string
  tinyEstoqueErro?: string | null
  tinyEstoqueLancadoEm?: string | null
  produto: {
    nome: string
    imagemUrl: string
  }
}

interface Pedido {
  id: string
  total: number
  status: "PENDENTE" | "PAGO" | "ENVIADO" | "ENTREGUE" | "CANCELADO" | string
  createdAt: string
  metodoPagamento?: string | null
  cliente: {
    nome: string
    email: string
    telefone?: string | null
  }
  itens: ItemPedido[]
}

type RotinaEstoque = {
  status: {
    em: number
    produtosAtualizados: number
    produtosFalharam: number
    voltaramAoEstoque: number
    movimentosReenviados: number
    novosCadastrados: number
    novosNaFila: number
    totalProdutos: number
    tinyConectado: boolean
    ultimaBuscaNovos?: number
    erro?: string
  } | null
  novosNaFila: number
  tinyConectado?: boolean
  agendamento: { ativo: true; cron: string; destino: string } | { ativo: false; motivo: string }
}

const haQuanto = (ms?: number) => {
  if (!ms) return "nunca"
  const min = Math.round((Date.now() - ms) / 60000)
  if (min < 1) return "agora há pouco"
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  return `há ${Math.round(h / 24)} dia(s)`
}

type FiltroProduto = "todos" | "sem-foto" | "esgotados" | "estoque-baixo" | "sem-categoria" | "na-home"

interface ResumoAdmin {
  avisosPendentes: number
  maisPedidosNoAviseMe: { produtoId: string; nome: string; pedidos: number }[]
  tiny: { conectado: boolean; movimentosPendentes: number; itensComErro: number }
  integracoes?: { tinyEstoqueAoVivo: boolean; tinyBaixaDeEstoque: boolean; infinitePay: boolean; emails: boolean; redis: boolean }
  siteUrl?: string
}

interface ApiCategoria {
  id?: string
  value?: string
  label?: string
  nome?: string
}

interface ApiTamanho {
  id: string
  nome?: string
  value?: string
}

interface ApiCor {
  id: string
  nome?: string
  value?: string
}

const TAMANHOS_INICIAIS: string[] = [
  "RN", "P", "M", "G", "GG", "1", "2", "3", "4", "6", "8", "10", "12", "14", "16", "Unico", "Animais", "Normais"
]

const CORES_INICIAIS: string[] = [
  "Preto", "Branco", "Azul", "Rosa", "Vermelho", "Amarelo", "Verde", "Cinza", "Bege", "Marrom", "Roxo", "Laranja", "Estampado"
]

const CATEGORIAS_INICIAIS: CategoriaItem[] = [
  { value: "CONJUNTOS", label: "Conjuntos" },
  { value: "VESTIDOS", label: "Vestidos" },
  { value: "BLUSAS", label: "Blusas e Camisetas" },
  { value: "CALCAS_SHORTS", label: "Calças e Shorts" },
  { value: "CALCADOS", label: "Calçados" },
  { value: "ACESSORIOS", label: "Acessórios" },
]

const OPCOES_FAIXA_ETARIA = [
  { value: "0-1", label: "Até 1 ano" },
  { value: "1-2", label: "1 a 2 anos" },
  { value: "3-5", label: "3 a 5 anos" },
  { value: "6-8", label: "6 a 8 anos" },
  { value: "9-plus", label: "+9 anos" },
]

const TODAS_FAIXAS_ETARIAS = OPCOES_FAIXA_ETARIA.map(
  (opcao) => opcao.value
)

function normalizarFaixasEtarias(valor: unknown): string[] {
  if (Array.isArray(valor)) {
    const valores = valor.flatMap((item) =>
      normalizarFaixasEtarias(item)
    )

    return [...new Set(valores)]
  }

  if (valor === null || valor === undefined) {
    return []
  }

  const bruto = String(valor).trim()

  if (!bruto) {
    return []
  }

  // Compatibilidade com o antigo valor "todas".
  if (
    bruto.toLowerCase() === "todas" ||
    bruto.toUpperCase() === "INFANTIL"
  ) {
    return [...TODAS_FAIXAS_ETARIAS]
  }

  const valores = bruto
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  return [
    ...new Set(
      valores.filter((item) =>
        TODAS_FAIXAS_ETARIAS.includes(item)
      )
    ),
  ]
}

function formatarFaixasEtarias(valor: unknown): string {
  const valores = normalizarFaixasEtarias(valor)

  if (valores.length === 0) {
    return "Não definida"
  }

  if (
    valores.length ===
    TODAS_FAIXAS_ETARIAS.length
  ) {
    return "Todas as faixas"
  }

  return valores
    .map(
      (valorFaixa) =>
        OPCOES_FAIXA_ETARIA.find(
          (opcao) => opcao.value === valorFaixa
        )?.label || valorFaixa
    )
    .join(" • ")
}

const OPCOES_LOCAIS = [
  { value: "HOME_DESTAQUE", label: "Vitrine Destaques (Home)" },
  { value: "HOME_NOVIDADES", label: "Lançamentos / Novidades (Home)" },
  { value: "HOME_PROMOCOES", label: "Seção Promoções (Home)" },
  { value: "CATALOGO_GERAL", label: "Apenas no Catálogo Geral" },
]

const formatarMoeda = (valor: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor || 0)
}

// ============================================================
// FOTOS: COMPACTAÇÃO PARA CELULAR / REDE MÓVEL
//
// O formulário antigo convertia a foto original diretamente
// para Base64 e colocava tudo dentro do JSON do produto.
// Fotos de celulares podem ter vários MB; o Base64 ainda
// aumenta o tamanho do arquivo em aproximadamente 33%.
// Aqui reduzimos dimensão e qualidade antes do envio.
// ============================================================
const MAX_DIMENSAO_IMAGEM = 1280
const QUALIDADE_IMAGEM = 0.76
const MAX_BYTES_IMAGEM = 650 * 1024
const MAX_BYTES_TOTAL_IMAGENS = 3 * 1024 * 1024

function lerBlobComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result === "string" && result) {
        resolve(result)
      } else {
        reject(new Error("Não foi possível preparar a imagem."))
      }
    }
    reader.onerror = () => reject(new Error("Falha ao ler a imagem."))
    reader.readAsDataURL(blob)
  })
}

function carregarImagemParaCanvas(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Este formato de imagem não pôde ser processado pelo navegador."))
    img.src = src
  })
}

async function comprimirImagemFonte(source: File | string): Promise<string> {
  const originalSource =
    typeof source === "string"
      ? source
      : await lerBlobComoDataUrl(source)

  // URLs normais já são compactas/externas e não precisam ser processadas.
  if (!originalSource.startsWith("data:")) {
    return originalSource.trim()
  }

  const img = await carregarImagemParaCanvas(originalSource)
  const larguraOriginal = img.naturalWidth || img.width
  const alturaOriginal = img.naturalHeight || img.height

  if (!larguraOriginal || !alturaOriginal) {
    throw new Error("Não foi possível identificar o tamanho da imagem.")
  }

  const escala = Math.min(
    1,
    MAX_DIMENSAO_IMAGEM / Math.max(larguraOriginal, alturaOriginal)
  )

  const largura = Math.max(1, Math.round(larguraOriginal * escala))
  const altura = Math.max(1, Math.round(alturaOriginal * escala))

  const canvas = document.createElement("canvas")
  canvas.width = largura
  canvas.height = altura

  const ctx = canvas.getContext("2d", { alpha: false })
  if (!ctx) {
    throw new Error("O navegador não conseguiu preparar a imagem.")
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, largura, altura)
  ctx.drawImage(img, 0, 0, largura, altura)

  const blobInicial = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", QUALIDADE_IMAGEM)
  )

  if (!blobInicial) {
    const fallback = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALIDADE_IMAGEM)
    )

    if (!fallback) {
      throw new Error("Não foi possível comprimir a imagem.")
    }

    return lerBlobComoDataUrl(fallback)
  }

  // Se ainda ficou grande, reduzimos novamente para manter o envio leve.
  if (blobInicial.size > MAX_BYTES_IMAGEM) {
    const blobMenor = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.58)
    )

    if (blobMenor && blobMenor.size < blobInicial.size) {
      return lerBlobComoDataUrl(blobMenor)
    }
  }

  return lerBlobComoDataUrl(blobInicial)
}

function tamanhoAproximadoDataUrl(dataUrl: string): number {
  if (!dataUrl.startsWith("data:")) return 0
  const base64 = dataUrl.split(",", 2)[1] || ""
  return Math.ceil((base64.length * 3) / 4)
}

export default function PaginaDashboardAdmin() {
  const [abaAtiva, setAbaAtiva] = useState<"geral" | "produtos" | "pedidos" | "clientes" | "conta" | "config">("geral")
  const [saindo, setSaindo] = useState<boolean>(false)
  const [sidebarAberta, setSidebarAberta] = useState<boolean>(false)

  // ESTADO DINÂMICO DE CATEGORIAS
  const [categorias, setCategorias] = useState<CategoriaItem[]>(CATEGORIAS_INICIAIS)
  const [novaCategoriaLabel, setNovaCategoriaLabel] = useState<string>("")
  const [modalGerenciarCategorias, setModalGerenciarCategorias] = useState<boolean>(false)

  // ESTADO DINÂMICO DE TAMANHOS
  const [opcoesTamanhos, setOpcoesTamanhos] = useState<TamanhoItem[]>(
    TAMANHOS_INICIAIS.map((t, index) => ({ id: `temp-${index}`, nome: t }))
  )
  const [novoTamanho, setNovoTamanho] = useState<string>("")
  const [modalGerenciarTamanhos, setModalGerenciarTamanhos] = useState<boolean>(false)

  // ESTADO DINÂMICO DE CORES
  const [opcoesCores, setOpcoesCores] = useState<CorItem[]>(
    CORES_INICIAIS.map((c, index) => ({ id: `temp-cor-${index}`, nome: c }))
  )
  const [novaCor, setNovaCor] = useState<string>("")
  const [modalGerenciarCores, setModalGerenciarCores] = useState<boolean>(false)

  // INPUT MANUAL DE TAMANHO E COR NO MODAL DO PRODUTO
  const [tamanhoManualInput, setTamanhoManualInput] = useState<string>("")
  const [corManualInput, setCorManualInput] = useState<string>("")

  // ESTADOS DE PRODUTOS
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregandoProdutos, setCarregandoProdutos] = useState<boolean>(false)
  const [buscaProduto, setBuscaProduto] = useState<string>("")
  const [modalProduto, setModalProduto] = useState<boolean>(false)
  const [produtoEditando, setProdutoEditando] = useState<Produto | null>(null)
  const [salvandoProduto, setSalvandoProduto] = useState<boolean>(false)
  const [produtoParaExcluir, setProdutoParaExcluir] = useState<Produto | null>(null)
  const [deletandoProduto, setDeletandoProduto] = useState<boolean>(false)

  // ESTADO DE SINCRONIZAÇÃO VIA API DO TINY ERP
  const [sincronizandoTiny, setSincronizandoTiny] = useState<boolean>(false)

  // Form Produto
  const [formNome, setFormNome] = useState<string>("")
  const [formDesc, setFormDesc] = useState<string>("")
  const [formPreco, setFormPreco] = useState<string>("")
  const [formPrecoPromocional, setFormPrecoPromocional] = useState<string>("")
  const [formEstoqueManual, setFormEstoqueManual] = useState<string>("0")
  
  // Múltiplas imagens
  const [formImagens, setFormImagens] = useState<string[]>([])
  const [novaUrlImagem, setNovaUrlImagem] = useState<string>("")

  const [formTamanhos, setFormTamanhos] = useState<string[]>([])
  const [formEstoquePorTamanho, setFormEstoquePorTamanho] = useState<Record<string, number>>({})
  
  const [formCores, setFormCores] = useState<string[]>([])
  const [formEstoquePorCor, setFormEstoquePorCor] = useState<Record<string, Record<string, number>>>({})
  const [formEstoquePorCorLegado, setFormEstoquePorCorLegado] = useState<Record<string, number>>({})
  const [matrizEstoqueAlterada, setMatrizEstoqueAlterada] = useState<boolean>(false)

  // Foto específica de cada cor do produto
  const [formImagensPorCor, setFormImagensPorCor] = useState<Record<string, string>>({})

  const [formGenero, setFormGenero] = useState<string>("masculino")
  const [formCategoria, setFormCategoria] = useState<string>("CONJUNTOS")
  const [formFaixaEtaria, setFormFaixaEtaria] = useState<string[]>(["0-1"]) 
  const [formEstacao, setFormEstacao] = useState<"" | "inverno" | "verao">("")
  const [formLocalCard, setFormLocalCard] = useState<string>("HOME_DESTAQUE")

  // Refs para inputs de arquivo e câmera
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  // ESTADOS DE CLIENTES
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregandoClientes, setCarregandoClientes] = useState<boolean>(false)
  const [buscaCliente, setBuscaCliente] = useState<string>("")
  const [clienteParaExcluir, setClienteParaExcluir] = useState<Cliente | null>(null)
  const [deletandoCliente, setDeletandoCliente] = useState<boolean>(false)

  // ESTADOS DE PEDIDOS
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [carregandoPedidos, setCarregandoPedidos] = useState<boolean>(false)
  const [buscaPedido, setBuscaPedido] = useState<string>("")
  const [pedidoDetalhes, setPedidoDetalhes] = useState<Pedido | null>(null)
  const [atualizandoStatus, setAtualizandoStatus] = useState<string | null>(null)
  const [pedidoParaExcluir, setPedidoParaExcluir] = useState<Pedido | null>(null)
  const [deletandoPedido, setDeletandoPedido] = useState<boolean>(false)
  const [filtroStatusPedido, setFiltroStatusPedido] = useState<string>("TODOS")
  const [temaEscuro, setTemaEscuro] = useState<boolean>(false)
  const [rotina, setRotina] = useState<RotinaEstoque | null>(null)

  // Status da atualização automática do estoque (atualiza a cada minuto)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const voltouDoTiny = params.get("tiny") === "conectado"
    const erroTiny = params.get("tinyError")
    if (voltouDoTiny || erroTiny) {
      // limpa a URL para não repetir ao recarregar
      window.history.replaceState(null, "", window.location.pathname)
    }
    if (erroTiny) exibirToast(`Tiny: ${erroTiny}`, "error", 10000)
    if (voltouDoTiny) {
      exibirToast("Tiny conectado! Atualizando o estoque agora…", "success", 8000)
      fetch("/api/admin/rotina", { method: "POST" })
        .then((r) => r.json())
        .then((d) => {
          if (d?.produtosAtualizados !== undefined) {
            exibirToast(`Estoque atualizado: ${d.produtosAtualizados} produto(s) conferidos no Tiny.`, "success", 8000)
          }
          carregar()
        })
        .catch(() => undefined)
    }

    const carregar = () =>
      fetch("/api/admin/rotina", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setRotina(d))
        .catch(() => undefined)
    carregar()
    const intervalo = setInterval(carregar, 60000)
    return () => clearInterval(intervalo)
  }, [])
  const [somAtivo, setSomAtivo] = useState<boolean>(true)
  const [somLiberado, setSomLiberado] = useState<boolean>(true)
  const [notificacoes, setNotificacoes] = useState<"ativas" | "pedir" | "bloqueadas" | "indisponivel">("indisponivel")
  const vendasConhecidas = useRef<Set<string> | null>(null)
  const somAtivoRef = useRef(true)

  // ---------- Aviso sonoro de nova venda ----------
  useEffect(() => {
    try {
      const salvo = localStorage.getItem("jk-admin-som")
      const ativo = salvo !== "desligado"
      setSomAtivo(ativo)
      somAtivoRef.current = ativo
    } catch {}
    liberarSonsNoPrimeiroToque()
    const pararDeObservar = aoMudarAudio(setSomLiberado)
    if (typeof Notification !== "undefined") {
      setNotificacoes(Notification.permission === "granted" ? "ativas" : Notification.permission === "denied" ? "bloqueadas" : "pedir")
    }
    return pararDeObservar
  }, [])

  useEffect(() => {
    const ehVenda = (p: Pedido) => ["PAGO", "ENVIADO", "ENTREGUE"].includes(p.status)

    const verificarVendas = async () => {
      try {
        const res = await fetch("/api/admin/pedidos", { cache: "no-store" })
        // Sessão expirada ou senha trocada em outro lugar: volta para o login
        if (res.status === 404 || res.status === 401) {
          window.location.href = `/${window.location.pathname.split("/")[1]}/login`
          return
        }
        if (!res.ok) return
        const lista: Pedido[] = await res.json()
        if (!Array.isArray(lista)) return
        const pagos = lista.filter(ehVenda)

        // Primeira leitura: só memoriza o que já existia (sem tocar)
        if (!vendasConhecidas.current) {
          vendasConhecidas.current = new Set(pagos.map((p) => p.id))
          return
        }

        const novas = pagos.filter((p) => !vendasConhecidas.current!.has(p.id))
        if (novas.length === 0) return
        novas.forEach((p) => vendasConhecidas.current!.add(p.id))
        setPedidos(lista)

        const total = novas.reduce((acc, p) => acc + (p.total || 0), 0)
        exibirToast(
          novas.length === 1
            ? `🎉 Nova venda! ${novas[0].cliente?.nome?.split(" ")[0] || "Cliente"} · ${formatarMoeda(total)}`
            : `🎉 ${novas.length} novas vendas! ${formatarMoeda(total)}`,
          "success",
          10000
        )
        if (somAtivoRef.current) {
          if (audioLiberado()) tocarSomNovaVenda()
          else tocarQuandoPuder(tocarSomNovaVenda) // toca quando alguém clicar no painel
        }
        if (document.visibilityState !== "visible" || !audioLiberado()) {
          notificarSistema(
            novas.length === 1 ? "💰 Nova venda!" : `💰 ${novas.length} novas vendas!`,
            `${novas[0].cliente?.nome || "Cliente"} · ${formatarMoeda(total)}`
          )
        }
        piscarTituloAba(novas.length === 1 ? "NOVA VENDA!" : `${novas.length} NOVAS VENDAS!`)
      } catch {
        // sem conexão: tenta de novo na próxima rodada
      }
    }

    verificarVendas()
    const intervalo = setInterval(verificarVendas, 20000)
    return () => clearInterval(intervalo)
  }, [])

  const alternarSom = () => {
    const novo = !somAtivo
    setSomAtivo(novo)
    somAtivoRef.current = novo
    try {
      localStorage.setItem("jk-admin-som", novo ? "ligado" : "desligado")
    } catch {}
    if (novo) {
      liberarSons()
      tocarSomNovaVenda() // amostra do som
    }
  }

  // Tema do painel: lembra a escolha; na primeira vez segue o sistema
  useEffect(() => {
    try {
      const salvo = localStorage.getItem("jk-admin-tema")
      setTemaEscuro(salvo ? salvo === "escuro" : window.matchMedia("(prefers-color-scheme: dark)").matches)
    } catch {
      // sem localStorage: fica no claro
    }
  }, [])

  const alternarTema = (e?: React.MouseEvent<HTMLElement>) => {
    const novo = !temaEscuro
    const aplicar = () => {
      setTemaEscuro(novo)
      try {
        localStorage.setItem("jk-admin-tema", novo ? "escuro" : "claro")
      } catch {}
    }

    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    const semAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!doc.startViewTransition || semAnimacao) {
      aplicar()
      return
    }

    // O círculo nasce no centro do botão clicado e cresce até cobrir a tela
    const alvo = e?.currentTarget?.getBoundingClientRect()
    const x = alvo ? alvo.left + alvo.width / 2 : window.innerWidth / 2
    const y = alvo ? alvo.top + alvo.height / 2 : window.innerHeight / 2
    const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    const raiz = document.documentElement.style
    raiz.setProperty("--tema-x", `${x}px`)
    raiz.setProperty("--tema-y", `${y}px`)
    raiz.setProperty("--tema-raio", `${raio}px`)

    doc.startViewTransition(() => flushSync(aplicar))
  }
  const [filtroProduto, setFiltroProduto] = useState<FiltroProduto>("todos")
  const [resumo, setResumo] = useState<ResumoAdmin | null>(null)

  // ESTADOS MINHA CONTA & CONFIG
  const [nomeAdmin, setNomeAdmin] = useState<string>("")
  const [emailAdmin, setEmailAdmin] = useState<string>("")
  const [senhaAtual, setSenhaAtual] = useState<string>("")
  const [novaSenha, setNovaSenha] = useState<string>("")
  const [salvandoConta, setSalvandoConta] = useState<boolean>(false)
  const [nomeLoja, setNomeLoja] = useState<string>("JKfashion Kids")

  // NOTIFICAÇÕES TOAST LOCAIS
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const exibirToast = (text: string, type: 'success' | 'error' = 'success', duracaoMs = 4000) => {
    setToastMessage({ text, type })
    setTimeout(() => setToastMessage((atual) => (atual?.text === text ? null : atual)), duracaoMs)
  }

  // ============================================================
  // SINCRONIZAÇÃO OLIST/TINY API V3
  // ============================================================
  // A API V3 não usa dataAlteracao para refletir necessariamente mudanças
  // de estoque. Por isso, a sincronização de estoque consulta os produtos do
  // site em lotes de até 28 detalhes por minuto, respeitando o limite de 30
  // leituras/minuto do plano Construa. A listagem de novos produtos usa
  // uma leitura adicional no primeiro passo.
  const handleSincronizarTiny = async () => {
    if (sincronizandoTiny) return

    setSincronizandoTiny(true)

    try {
      console.log("=== INÍCIO DA SINCRONIZAÇÃO OLIST/TINY V3 ===")

      const prepareRes = await fetch("/api/admin/produtos/sincronizar-tiny", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "prepare-quick" }),
        cache: "no-store",
      })

      const prepareRaw = await prepareRes.text()
      let prepareData: any = {}
      try {
        prepareData = prepareRaw ? JSON.parse(prepareRaw) : {}
      } catch {
        throw new Error(`O servidor não retornou JSON válido ao preparar a sincronização. HTTP ${prepareRes.status}`)
      }

      if (prepareData.code === "NOT_CONNECTED") {
        exibirToast("Conecte o Olist/Tiny primeiro. Abrindo autorização...", "error")
        window.location.href = "/api/tiny/oauth"
        return
      }

      if (!prepareRes.ok || !prepareData.success) {
        throw new Error(prepareData.error || `Erro HTTP ${prepareRes.status} ao preparar a sincronização.`)
      }

      const entries = Array.isArray(prepareData.entries) ? prepareData.entries : []

      if (entries.length === 0) {
        const detalhe = [
          Number(prepareData.unmatchedExisting) > 0 ? `${prepareData.unmatchedExisting} produtos do site sem correspondência` : "",
          Number(prepareData.ambiguousExisting) > 0 ? `${prepareData.ambiguousExisting} correspondências ambíguas` : "",
        ].filter(Boolean).join("; ")
        exibirToast(
          detalhe || "Nenhum produto foi encontrado no catálogo do Olist/Tiny.",
          detalhe ? "error" : "success"
        )
        return
      }

      const batchSize = 4
      const totalBatches = Math.ceil(entries.length / batchSize)

      let criados = 0
      let atualizados = 0
      let ignorados = 0
      let falhas = 0
      let estoqueAlterado = 0
      let variacoes = 0
      let processados = 0

      for (let inicio = 0; inicio < entries.length; inicio += batchSize) {
        const lote = entries.slice(inicio, inicio + batchSize)
        const loteNumero = Math.floor(inicio / batchSize) + 1

        if (loteNumero > 1) {
          // Construa: 30 leituras/min. 5 detalhes por lote + intervalo de 12s mantém margem para as leituras de preparação.
          const esperaMs = 15000
          exibirToast(`Aguardando limite da API... próximo lote em ${Math.ceil(esperaMs / 1000)}s (${loteNumero}/${totalBatches}).`)
          await new Promise((resolve) => setTimeout(resolve, esperaMs))
        }

        exibirToast(`Sincronizando lote ${loteNumero}/${totalBatches}: ${processados}/${entries.length} produtos processados...`)
        console.log(`=== SINCRONIZAÇÃO LOTE ${loteNumero}/${totalBatches} ===`, lote)

        const batchRes = await fetch("/api/admin/produtos/sincronizar-tiny", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "stock-batch", entries: lote }),
          cache: "no-store",
        })

        const batchRaw = await batchRes.text()
        let batchData: any = {}
        try {
          batchData = batchRaw ? JSON.parse(batchRaw) : {}
        } catch {
          throw new Error(`O servidor não retornou JSON válido no lote ${loteNumero}/${totalBatches}. HTTP ${batchRes.status}`)
        }

        if (batchData.code === "NOT_CONNECTED") {
          exibirToast("A conexão com Olist/Tiny expirou. Reconecte a conta.", "error")
          return
        }

        if (!batchRes.ok || !batchData.success) {
          throw new Error(batchData.error || `Erro HTTP ${batchRes.status} no lote ${loteNumero}/${totalBatches}.`)
        }

        criados += Number(batchData.criados) || 0
        atualizados += Number(batchData.atualizados) || 0
        ignorados += Number(batchData.ignorados) || 0
        falhas += Number(batchData.falhas) || 0
        estoqueAlterado += Number(batchData.estoqueAlterado) || 0
        variacoes += Number(batchData.variacoesProcessadas) || 0

        if (Array.isArray(batchData.diagnosticos) && batchData.diagnosticos.length > 0) {
          console.table(batchData.diagnosticos)
        }
        processados += Number(batchData.processados) || 0

        // Se o Olist devolveu 429, esperamos uma janela inteira e repetimos
        // somente os itens que falharam. Nunca consideramos 429 como estoque 0.
        if (batchData.rateLimited && Array.isArray(batchData.failedEntries) && batchData.failedEntries.length > 0) {
          const retryEntries = batchData.failedEntries
          const retryMs = Math.max(65000, Number(batchData.retryAfterMs) || 65000)
          exibirToast(`Limite da API atingido. Aguardando ${Math.ceil(retryMs / 1000)}s para repetir apenas os ${retryEntries.length} produtos que falharam...`, "error")
          await new Promise((resolve) => setTimeout(resolve, retryMs))

          const retryRes = await fetch("/api/admin/produtos/sincronizar-tiny", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "stock-batch", entries: retryEntries }),
            cache: "no-store",
          })
          const retryRaw = await retryRes.text()
          const retryData = retryRaw ? JSON.parse(retryRaw) : {}
          if (!retryRes.ok || !retryData.success) {
            throw new Error(retryData.error || `Erro HTTP ${retryRes.status} ao repetir o lote ${loteNumero}/${totalBatches}.`)
          }
          criados += Number(retryData.criados) || 0
          atualizados += Number(retryData.atualizados) || 0
          ignorados += Number(retryData.ignorados) || 0
          falhas += Number(retryData.falhas) || 0
          estoqueAlterado += Number(retryData.estoqueAlterado) || 0
          variacoes += Number(retryData.variacoesProcessadas) || 0
          processados += Number(retryData.processados) || 0
          if (Array.isArray(retryData.diagnosticos) && retryData.diagnosticos.length > 0) {
            console.table(retryData.diagnosticos)
          }
        }
      }

      await carregarProdutos()

      const mensagem =
        `Sincronização concluída: ${criados} novos, ${atualizados} verificados, ` +
        `${estoqueAlterado} estoques realmente alterados, ${ignorados} ignorados, ` +
        `${falhas} falhas e ${variacoes} variações em ${processados} produtos.`

      exibirToast(mensagem, falhas > 0 ? "error" : "success")
      console.log("=== SINCRONIZAÇÃO OLIST/TINY V3 CONCLUÍDA ===", {
        totalProdutos: entries.length,
        criados,
        atualizados,
        estoqueAlterado,
        ignorados,
        falhas,
        variacoes,
        semCorrespondencia: prepareData.unmatchedExisting || 0,
        ambiguos: prepareData.ambiguousExisting || 0,
      })
    } catch (error) {
      console.error("=== ERRO NA SINCRONIZAÇÃO OLIST/TINY V3 ===")
      console.error(error)
      exibirToast(
        error instanceof Error ? error.message : "Erro de conexão ao sincronizar com Olist/Tiny.",
        "error"
      )
    } finally {
      setSincronizandoTiny(false)
    }
  }


  // RECONCILIAÇÃO COMPLETA OLIST/TINY V3
  // Mantida separada da sincronização rápida para conferir todo o catálogo
  // quando necessário. Usa as associações devolvidas pelo endpoint prepare-full.
  const handleReconcilacaoCompletaTiny = async () => {
    if (sincronizandoTiny) return

    setSincronizandoTiny(true)

    try {
      console.log("=== INÍCIO DA RECONCILIAÇÃO COMPLETA OLIST/TINY V3 ===")

      const prepareRes = await fetch("/api/admin/produtos/sincronizar-tiny", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "prepare-full" }),
        cache: "no-store",
      })

      const prepareRaw = await prepareRes.text()
      let prepareData: any = {}
      try {
        prepareData = prepareRaw ? JSON.parse(prepareRaw) : {}
      } catch {
        throw new Error(
          `O servidor não retornou JSON válido ao preparar a reconciliação. HTTP ${prepareRes.status}`
        )
      }

      if (prepareData.code === "NOT_CONNECTED") {
        exibirToast("Conecte o Olist/Tiny primeiro. Abrindo autorização...", "error")
        window.location.href = "/api/tiny/oauth"
        return
      }

      if (!prepareRes.ok || !prepareData.success) {
        throw new Error(
          prepareData.error ||
          `Erro HTTP ${prepareRes.status} ao preparar a reconciliação.`
        )
      }

      const entries = Array.isArray(prepareData.entries)
        ? prepareData.entries
            .filter((entry: any) => entry && typeof entry === "object" && entry.tinyId)
            .map((entry: any) => ({
              siteId: entry.siteId ? String(entry.siteId) : null,
              tinyId: String(entry.tinyId),
              nomeSite: entry.nomeSite ? String(entry.nomeSite) : undefined,
              nomeTiny: entry.nomeTiny ? String(entry.nomeTiny) : undefined,
              isNew: Boolean(entry.isNew),
            }))
        : []

      if (entries.length === 0) {
        exibirToast("Nenhum produto com correspondência foi encontrado para a reconciliação.", "error")
        return
      }

      const batchSize = 4
      const totalBatches = Math.ceil(entries.length / batchSize)

      let criados = 0
      let atualizados = 0
      let ignorados = 0
      let falhas = 0
      let variacoes = 0
      let processados = 0

      for (let inicio = 0; inicio < entries.length; inicio += batchSize) {
        const lote = entries.slice(inicio, inicio + batchSize)
        const loteNumero = Math.floor(inicio / batchSize) + 1

        if (loteNumero > 1) {
          const esperaMs = 15000
          exibirToast(
            `Aguardando limite da API... próximo lote em ${Math.ceil(esperaMs / 1000)}s (${loteNumero}/${totalBatches}).`
          )
          await new Promise((resolve) => setTimeout(resolve, esperaMs))
        }

        exibirToast(
          `Reconciliação lote ${loteNumero}/${totalBatches}: ${processados}/${entries.length} produtos processados...`
        )

        const batchRes = await fetch("/api/admin/produtos/sincronizar-tiny", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "full-batch", entries: lote }),
          cache: "no-store",
        })

        const batchRaw = await batchRes.text()
        let batchData: any = {}
        try {
          batchData = batchRaw ? JSON.parse(batchRaw) : {}
        } catch {
          throw new Error(
            `O servidor não retornou JSON válido no lote ${loteNumero}/${totalBatches}. HTTP ${batchRes.status}`
          )
        }

        if (batchData.code === "NOT_CONNECTED") {
          exibirToast("A conexão com Olist/Tiny expirou. Reconecte a conta.", "error")
          return
        }

        if (!batchRes.ok || !batchData.success) {
          throw new Error(
            batchData.error ||
            `Erro HTTP ${batchRes.status} no lote ${loteNumero}/${totalBatches}.`
          )
        }

        criados += Number(batchData.criados) || 0
        atualizados += Number(batchData.atualizados) || 0
        ignorados += Number(batchData.ignorados) || 0
        falhas += Number(batchData.falhas) || 0
        variacoes += Number(batchData.variacoesProcessadas) || 0
        processados += Number(batchData.processados) || lote.length
      }

      await carregarProdutos()

      const mensagem =
        `Reconciliação completa concluída: ${criados} novos, ${atualizados} atualizados, ` +
        `${ignorados} ignorados, ${falhas} falhas e ${variacoes} variações em ${processados} produtos.`

      exibirToast(mensagem, falhas > 0 ? "error" : "success")

      console.log("=== RECONCILIAÇÃO COMPLETA OLIST/TINY V3 CONCLUÍDA ===", {
        totalProdutos: entries.length,
        criados,
        atualizados,
        ignorados,
        falhas,
        variacoes,
      })
    } catch (error) {
      console.error("=== ERRO NA RECONCILIAÇÃO COMPLETA OLIST/TINY V3 ===")
      console.error(error)
      exibirToast(
        error instanceof Error
          ? error.message
          : "Erro de conexão durante a reconciliação completa.",
        "error"
      )
    } finally {
      setSincronizandoTiny(false)
    }
  }

  // BUSCAR CATEGORIAS DO BANCO DE DADOS (API)
  const carregarCategorias = async () => {
    try {
      const res = await fetch("/api/admin/categorias")
      if (res.ok) {
        const data: ApiCategoria[] = await res.json()
        if (Array.isArray(data) && data.length > 0) {
          const catsFormatadas: CategoriaItem[] = data
            .map((cat) => ({
              id: cat.id,
              // Categoria.nome é a chave primária no schema atual.
              value: String(cat.nome || cat.value || cat.id || "").trim(),
              label: String(cat.nome || cat.label || cat.value || cat.id || "").trim(),
            }))
            .filter((cat) => Boolean(cat.value))
          setCategorias(catsFormatadas)
        }
      }
    } catch (error) {
      console.error("Erro ao carregar categorias da API:", error)
    }
  }

  // BUSCAR TAMANHOS DO BANCO DE DADOS (API)
  const carregarTamanhos = async () => {
    try {
      const res = await fetch("/api/admin/tamanhos")
      if (res.ok) {
        const data: ApiTamanho[] = await res.json()
        if (Array.isArray(data) && data.length > 0) {
          const tamanhosFormatados: TamanhoItem[] = data.map((t) => ({
            id: t.id,
            nome: t.nome || t.value || ""
          }))
          setOpcoesTamanhos(tamanhosFormatados)
        }
      }
    } catch (error) {
      console.error("Erro ao carregar tamanhos da API:", error)
    }
  }

  // BUSCAR CORES DO BANCO DE DADOS (API)
  const carregarCores = async () => {
    try {
      const res = await fetch("/api/admin/cores")
      if (res.ok) {
        const data: ApiCor[] = await res.json()
        if (Array.isArray(data) && data.length > 0) {
          const coresFormatadas: CorItem[] = data.map((c) => ({
            id: c.id,
            nome: c.nome || c.value || ""
          }))
          setOpcoesCores(coresFormatadas)
        }
      }
    } catch (error) {
      console.error("Erro ao carregar cores da API:", error)
    }
  }

  // HANDLERS DE CATEGORIAS
  const handleAdicionarCategoria = async (e: React.FormEvent) => {
    e.preventDefault()
    const nomeFormatado = novaCategoriaLabel.trim()
    if (!nomeFormatado) return

    try {
      const res = await fetch("/api/admin/categorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nomeFormatado }),
      })

      if (res.ok) {
        const novaCatBanco: ApiCategoria = await res.json()
        const catItem: CategoriaItem = {
          id: novaCatBanco.id,
          // Categoria.nome é a chave primária no schema atual.
          value: String(novaCatBanco.nome || novaCatBanco.value || novaCatBanco.id || nomeFormatado).trim(),
          label: String(novaCatBanco.nome || novaCatBanco.label || novaCatBanco.value || novaCatBanco.id || nomeFormatado).trim(),
        }

        setCategorias((prev) => {
          if (prev.some((c) => c.value === catItem.value)) return prev
          return [...prev, catItem]
        })
        setFormCategoria(catItem.value)
        setNovaCategoriaLabel("")
        exibirToast(`Categoria "${nomeFormatado}" adicionada!`)
      } else {
        const data = await res.json().catch(() => ({}))
        alert(data.erro || data.error || "Erro ao adicionar categoria.")
      }
    } catch (error) {
      console.error("Erro ao salvar categoria:", error)
      alert("Erro de conexão ao salvar categoria.")
    }
  }

  const handleDeletarCategoria = async (valueParaRemover: string) => {
    if (categorias.length <= 1) {
      alert("A loja precisa ter pelo menos uma categoria cadastrada.")
      return
    }

    try {
      const res = await fetch(`/api/admin/categorias/${encodeURIComponent(valueParaRemover)}`, {
        method: "DELETE",
      })

      if (res.ok) {
        const novasCategorias = categorias.filter((c) => c.value !== valueParaRemover)
        setCategorias(novasCategorias)

        if (formCategoria === valueParaRemover && novasCategorias.length > 0) {
          setFormCategoria(novasCategorias[0].value)
        }

        await carregarCategorias()
        exibirToast("Categoria removida com sucesso!")
      } else {
        const data = await res.json().catch(() => ({}))
        alert(data.erro || data.error || "Não foi possível excluir a categoria.")
      }
    } catch (error) {
      console.error("Erro ao excluir categoria:", error)
      alert("Erro de conexão ao excluir categoria.")
    }
  }

  // HANDLERS DE TAMANHOS GLOBAIS
  const handleAdicionarTamanho = async (e: React.FormEvent) => {
    e.preventDefault()
    const tamFormatado = novoTamanho.trim()
    if (!tamFormatado) return

    if (opcoesTamanhos.some((t) => (t.nome || "").toLowerCase() === tamFormatado.toLowerCase())) {
      alert("Este tamanho já existe no banco!")
      return
    }

    try {
      const res = await fetch("/api/admin/tamanhos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: tamFormatado }),
      })

      if (res.ok) {
        const novoTamBanco: ApiTamanho = await res.json()
        setOpcoesTamanhos((prev) => [
          ...prev, 
          { id: novoTamBanco.id || String(Date.now()), nome: novoTamBanco.nome || tamFormatado }
        ])
        setNovoTamanho("")
        exibirToast(`Tamanho "${tamFormatado}" adicionado!`)
      } else {
        setOpcoesTamanhos((prev) => [...prev, { id: `local-${Date.now()}`, nome: tamFormatado }])
        setNovoTamanho("")
      }
    } catch (error) {
      console.error("Erro ao salvar tamanho:", error)
      setOpcoesTamanhos((prev) => [...prev, { id: `local-${Date.now()}`, nome: tamFormatado }])
      setNovoTamanho("")
    }
  }

  const handleDeletarTamanho = async (tamanhoItem: string | { id: string; nome: string }) => {
    const idParaDeletar = typeof tamanhoItem === 'object' ? tamanhoItem.id : tamanhoItem
    const nomeParaFiltro = typeof tamanhoItem === 'object' ? tamanhoItem.nome : tamanhoItem

    if (idParaDeletar.startsWith("temp-") || idParaDeletar.startsWith("local-")) {
      setOpcoesTamanhos((prev) => prev.filter((t) => t.id !== idParaDeletar && t.nome !== nomeParaFiltro))
      if (formTamanhos.includes(nomeParaFiltro)) {
        handleRemoverTamanhoDoProduto(nomeParaFiltro)
      }
      exibirToast("Tamanho removido!")
      return
    }

    try {
      const res = await fetch(`/api/admin/tamanhos/${idParaDeletar}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        const erroData = await res.json().catch(() => null)
        throw new Error(erroData?.erro || `Erro HTTP: ${res.status}`)
      }

      setOpcoesTamanhos((prev) => prev.filter((t) => t.id !== idParaDeletar && t.nome !== nomeParaFiltro))

      if (formTamanhos.includes(nomeParaFiltro)) {
        handleRemoverTamanhoDoProduto(nomeParaFiltro)
      }
      exibirToast("Tamanho excluído do banco!")
    } catch (error: any) {
      console.error("Detalhe do erro ao deletar tamanho:", error)
      setOpcoesTamanhos((prev) => prev.filter((t) => t.id !== idParaDeletar && t.nome !== nomeParaFiltro))
      if (formTamanhos.includes(nomeParaFiltro)) {
        handleRemoverTamanhoDoProduto(nomeParaFiltro)
      }
    }
  }

  // HANDLERS DE CORES GLOBAIS
  const handleAdicionarCor = async (e: React.FormEvent) => {
    e.preventDefault()
    const corFormatada = novaCor.trim()
    if (!corFormatada) return

    if (opcoesCores.some((c) => (c.nome || "").toLowerCase() === corFormatada.toLowerCase())) {
      alert("Esta cor já existe no banco!")
      return
    }

    try {
      const res = await fetch("/api/admin/cores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: corFormatada }),
      })

      if (res.ok) {
        const novaCorBanco: ApiCor = await res.json()
        setOpcoesCores((prev) => [
          ...prev, 
          { id: novaCorBanco.id || String(Date.now()), nome: novaCorBanco.nome || corFormatada }
        ])
        setNovaCor("")
        exibirToast(`Cor "${corFormatada}" adicionada!`)
      } else {
        setOpcoesCores((prev) => [...prev, { id: `local-cor-${Date.now()}`, nome: corFormatada }])
        setNovaCor("")
      }
    } catch (error) {
      console.error("Erro ao salvar cor:", error)
      setOpcoesCores((prev) => [...prev, { id: `local-cor-${Date.now()}`, nome: corFormatada }])
      setNovaCor("")
    }
  }

  const handleDeletarCor = async (corItem: string | { id: string; nome: string }) => {
    const idParaDeletar = typeof corItem === 'object' ? corItem.id : corItem
    const nomeParaFiltro = typeof corItem === 'object' ? corItem.nome : corItem

    if (idParaDeletar.startsWith("temp-cor-") || idParaDeletar.startsWith("local-cor-")) {
      setOpcoesCores((prev) => prev.filter((c) => c.id !== idParaDeletar && c.nome !== nomeParaFiltro))
      if (formCores.includes(nomeParaFiltro)) {
        handleRemoverCorDoProduto(nomeParaFiltro)
      }
      exibirToast("Cor removida!")
      return
    }

    try {
      const res = await fetch(`/api/admin/cores/${idParaDeletar}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        const erroData = await res.json().catch(() => null)
        throw new Error(erroData?.erro || `Erro HTTP: ${res.status}`)
      }

      setOpcoesCores((prev) => prev.filter((c) => c.id !== idParaDeletar && c.nome !== nomeParaFiltro))

      if (formCores.includes(nomeParaFiltro)) {
        handleRemoverCorDoProduto(nomeParaFiltro)
      }
      exibirToast("Cor excluída do banco!")
    } catch (error: any) {
      console.error("Detalhe do erro ao deletar cor:", error)
      setOpcoesCores((prev) => prev.filter((c) => c.id !== idParaDeletar && c.nome !== nomeParaFiltro))
      if (formCores.includes(nomeParaFiltro)) {
        handleRemoverCorDoProduto(nomeParaFiltro)
      }
    }
  }

  // GERENCIAMENTO DE TAMANHOS NO PRODUTO ATUAL
  const toggleTamanho = (tam: string) => {
    setFormTamanhos((prev) => {
      const existe = prev.includes(tam)
      if (existe) {
        const novosTamanhos = prev.filter((t) => t !== tam)
        const novoEstoque = { ...formEstoquePorTamanho }
        delete novoEstoque[tam]
        setFormEstoquePorTamanho(novoEstoque)

        setFormEstoquePorCor((prevEstoque) => {
          const novo: Record<string, Record<string, number>> = {}
          Object.entries(prevEstoque).forEach(([cor, tamanhos]) => {
            const linha = { ...tamanhos }
            delete linha[tam]
            novo[cor] = linha
          })
          return novo
        })

        setMatrizEstoqueAlterada(true)
        return novosTamanhos
      } else {
        setFormEstoquePorTamanho((prevEstoque) => ({
          ...prevEstoque,
          [tam]: prevEstoque[tam] ?? 0,
        }))
        setFormEstoquePorCor((prevEstoque) => {
          const novo: Record<string, Record<string, number>> = {}
          Object.entries(prevEstoque).forEach(([cor, tamanhos]) => {
            novo[cor] = { ...tamanhos, [tam]: tamanhos?.[tam] ?? 0 }
          })
          return novo
        })
        setMatrizEstoqueAlterada(true)
        return [...prev, tam]
      }
    })
  }

  const handleRemoverTamanhoDoProduto = (tamNome: string) => {
    setFormTamanhos((prev) => prev.filter((t) => t !== tamNome))
    setFormEstoquePorTamanho((prev) => {
      const novo = { ...prev }
      delete novo[tamNome]
      return novo
    })
    setFormEstoquePorCor((prev) => {
      const novo: Record<string, Record<string, number>> = {}
      Object.entries(prev).forEach(([cor, tamanhos]) => {
        const linha = { ...tamanhos }
        delete linha[tamNome]
        novo[cor] = linha
      })
      return novo
    })
    setMatrizEstoqueAlterada(true)
  }

  const handleAdicionarTamanhoManualAoProduto = () => {
    const nomeFormatado = tamanhoManualInput.trim()
    if (!nomeFormatado) return

    if (!formTamanhos.includes(nomeFormatado)) {
      setFormTamanhos((prev) => [...prev, nomeFormatado])
      setFormEstoquePorTamanho((prev) => ({
        ...prev,
        [nomeFormatado]: prev[nomeFormatado] ?? 0,
      }))
      setFormEstoquePorCor((prev) => {
        const novo: Record<string, Record<string, number>> = {}
        Object.entries(prev).forEach(([cor, tamanhos]) => {
          novo[cor] = { ...tamanhos, [nomeFormatado]: tamanhos?.[nomeFormatado] ?? 0 }
        })
        return novo
      })
    }

    if (!opcoesTamanhos.some((t) => (t.nome || "").toLowerCase() === nomeFormatado.toLowerCase())) {
      setOpcoesTamanhos((prev) => [...prev, { id: `local-${Date.now()}`, nome: nomeFormatado }])
    }

    setMatrizEstoqueAlterada(true)
    setTamanhoManualInput("")
  }

  const handleQtdTamanhoChange = (tamanho: string, quantidade: number) => {
    setFormEstoquePorTamanho((prev) => ({
      ...prev,
      [tamanho]: Math.max(0, quantidade),
    }))
  }

  // GERENCIAMENTO DE CORES NO PRODUTO ATUAL
  const toggleCor = (cor: string) => {
    setFormCores((prev) => {
      const existe = prev.includes(cor)

      if (existe) {
        const novasCores = prev.filter((c) => c !== cor)

        setFormEstoquePorCor((prevEstoque) => {
          const novo = { ...prevEstoque }
          delete novo[cor]
          return novo
        })

        setFormEstoquePorCorLegado((prevEstoque) => {
          const novo = { ...prevEstoque }
          delete novo[cor]
          return novo
        })

        setFormImagensPorCor((prevImagens) => {
          const novo = { ...prevImagens }
          delete novo[cor]
          return novo
        })

        setMatrizEstoqueAlterada(true)
        return novasCores
      }

      setFormEstoquePorCor((prevEstoque) => ({
        ...prevEstoque,
        [cor]: formTamanhos.reduce((acc, tam) => ({
          ...acc,
          [tam]: prevEstoque[cor]?.[tam] ?? 0,
        }), {} as Record<string, number>),
      }))

      if (formTamanhos.length === 0) {
        setFormEstoquePorCorLegado((prevEstoque) => ({
          ...prevEstoque,
          [cor]: prevEstoque[cor] ?? 0,
        }))
      }

      setMatrizEstoqueAlterada(formTamanhos.length > 0 ? true : false)
      return [...prev, cor]
    })
  }

  const handleRemoverCorDoProduto = (corNome: string) => {
    setFormCores((prev) => prev.filter((c) => c !== corNome))
    setFormEstoquePorCor((prev) => {
      const novo = { ...prev }
      delete novo[corNome]
      return novo
    })
    setFormEstoquePorCorLegado((prev) => {
      const novo = { ...prev }
      delete novo[corNome]
      return novo
    })
    setMatrizEstoqueAlterada(true)
    setFormImagensPorCor((prev) => {
      const novo = { ...prev }
      delete novo[corNome]
      return novo
    })
  }

  const handleAdicionarCorManualAoProduto = () => {
    const nomeFormatado = corManualInput.trim()
    if (!nomeFormatado) return

    if (!formCores.includes(nomeFormatado)) {
      setFormCores((prev) => [...prev, nomeFormatado])
      setFormEstoquePorCor((prev) => ({
        ...prev,
        [nomeFormatado]: formTamanhos.reduce((acc, tam) => ({
          ...acc,
          [tam]: 0,
        }), {} as Record<string, number>),
      }))
      if (formTamanhos.length === 0) {
        setFormEstoquePorCorLegado((prev) => ({
          ...prev,
          [nomeFormatado]: prev[nomeFormatado] ?? 0,
        }))
      }
    }

    if (!opcoesCores.some((c) => (c.nome || "").toLowerCase() === nomeFormatado.toLowerCase())) {
      setOpcoesCores((prev) => [...prev, { id: `local-cor-${Date.now()}`, nome: nomeFormatado }])
    }

    setMatrizEstoqueAlterada(true)
    setCorManualInput("")
  }

  const handleImagemCorFileChange = async (cor: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""

    if (!file) return

    try {
      const imagemCompactada = await comprimirImagemFonte(file)
      setFormImagensPorCor((prev) => ({
        ...prev,
        [cor]: imagemCompactada,
      }))
      exibirToast("Foto da cor preparada para o celular.")
    } catch (error) {
      console.error("Erro ao processar foto da cor:", error)
      alert(
        error instanceof Error
          ? error.message
          : "Não foi possível processar esta foto. Tente JPG, PNG ou WEBP."
      )
    }
  }

  const handleImagemCorUrlChange = (cor: string, url: string) => {
    setFormImagensPorCor((prev) => ({
      ...prev,
      [cor]: url,
    }))
  }

  const handleRemoverImagemCor = (cor: string) => {
    setFormImagensPorCor((prev) => {
      const novo = { ...prev }
      delete novo[cor]
      return novo
    })
  }

  const handleQtdCorSemTamanhoChange = (cor: string, quantidade: number) => {
    setFormEstoquePorCorLegado((prev) => ({
      ...prev,
      [cor]: Math.max(0, quantidade),
    }))
  }

  const handleQtdCorTamanhoChange = (cor: string, tamanho: string, quantidade: number) => {
    setFormEstoquePorCor((prev) => ({
      ...prev,
      [cor]: {
        ...(prev[cor] || {}),
        [tamanho]: Math.max(0, quantidade),
      },
    }))
    setMatrizEstoqueAlterada(true)
  }

  const obterEstoqueDaMatriz = (cor: string, tamanho: string) => {
    return Number(formEstoquePorCor[cor]?.[tamanho] ?? 0) || 0
  }

  // Converte o estoque de uma cor para um número seguro para exibição.
  // O Tiny pode fornecer:
  //   "Azul": 6
  // ou:
  //   "Azul": { P: 2, M: 3, G: 1 }
  const obterTotalEstoqueCorProduto = (
    produto: Produto,
    cor: string
  ): number => {
    const valor = produto.estoquePorCor?.[cor]

    if (typeof valor === "number") {
      return Math.max(0, valor)
    }

    if (valor && typeof valor === "object" && !Array.isArray(valor)) {
      return Object.values(valor).reduce(
        (total, quantidade) => total + (Number(quantidade) || 0),
        0
      )
    }

    return 0
  }

  const totalEstoqueMatriz = formCores.reduce(
    (total, cor) =>
      total + formTamanhos.reduce(
        (subtotal, tam) => subtotal + obterEstoqueDaMatriz(cor, tam),
        0
      ),
    0
  )

  const totalEstoqueLegado = formCores.reduce(
    (total, cor) => total + (formEstoquePorCorLegado[cor] || 0),
    0
  )

  const totalEstoqueCalculado = formCores.length > 0 && formTamanhos.length > 0
    ? (matrizEstoqueAlterada || Object.keys(formEstoquePorCorLegado).length === 0
        ? totalEstoqueMatriz
        : totalEstoqueLegado)
    : formTamanhos.length > 0
    ? formTamanhos.reduce((acc, tam) => acc + (formEstoquePorTamanho[tam] || 0), 0)
    : formCores.length > 0
    ? totalEstoqueLegado
    : 0

  const estoquePorCorFinal = formCores.length > 0 && formTamanhos.length > 0
    ? (matrizEstoqueAlterada || Object.keys(formEstoquePorCorLegado).length === 0
        ? formEstoquePorCor
        : formEstoquePorCorLegado)
    : formCores.reduce((acc, cor) => {
        acc[cor] = formEstoquePorCorLegado[cor] ?? 0
        return acc
      }, {} as Record<string, number>)

  const estoquePorTamanhoFinal = formCores.length > 0 && formTamanhos.length > 0
    ? formTamanhos.reduce((acc, tam) => {
        acc[tam] = formCores.reduce(
          (total, cor) => total + obterEstoqueDaMatriz(cor, tam),
          0
        )
        return acc
      }, {} as Record<string, number>)
    : formEstoquePorTamanho

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""

    if (!file) return

    // Evita travamentos de memória em celulares ao carregar fotos enormes.
    if (file.size > 20 * 1024 * 1024) {
      alert("Esta foto tem mais de 20 MB. Escolha uma foto menor.")
      return
    }

    try {
      const imagemCompactada = await comprimirImagemFonte(file)
      setFormImagens((prev) => [...prev, imagemCompactada])
      exibirToast("Foto preparada e compactada para o envio.")
    } catch (error) {
      console.error("Erro ao processar imagem do produto:", error)
      alert(
        error instanceof Error
          ? error.message
          : "Não foi possível processar esta foto. Tente JPG, PNG ou WEBP."
      )
    }
  }

  const handleAdicionarUrlImagem = () => {
    if (!novaUrlImagem.trim()) return
    setFormImagens((prev) => [...prev, novaUrlImagem.trim()])
    setNovaUrlImagem("")
  }

  const handleDefinirCapaImagem = (index: number) => {
    if (index === 0) return
    setFormImagens((prev) => {
      const novas = [...prev]
      const [item] = novas.splice(index, 1)
      novas.unshift(item)
      return novas
    })
    exibirToast("Imagem definida como capa principal!")
  }

  const handleRemoverImagem = (index: number) => {
    setFormImagens((prev) => prev.filter((_, i) => i !== index))
  }

  const carregarProdutos = async () => {
    setCarregandoProdutos(true)
    try {
      // Sempre consulta o estoque atual no banco.
      // O timestamp evita respostas antigas do navegador/CDN.
      const res = await fetch(`/api/admin/produtos?ts=${Date.now()}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache",
        },
      })

      if (res.ok) {
        const data: Produto[] = await res.json()
        setProdutos(data)
      } else {
        console.error("Erro ao carregar produtos. HTTP", res.status)
      }
    } catch (err) {
      console.error("Erro ao carregar produtos:", err)
    } finally {
      setCarregandoProdutos(false)
    }
  }

  const carregarClientes = async () => {
    setCarregandoClientes(true)
    try {
      const res = await fetch("/api/admin/clientes")
      if (res.ok) setClientes(await res.json())
    } catch (err) {
      console.error("Erro ao carregar clientes:", err)
    } finally {
      setCarregandoClientes(false)
    }
  }

  const carregarPedidos = async () => {
    setCarregandoPedidos(true)
    try {
      const res = await fetch("/api/admin/pedidos")
      if (res.ok) setPedidos(await res.json())
    } catch (err) {
      console.error("Erro ao carregar pedidos:", err)
    } finally {
      setCarregandoPedidos(false)
    }
  }

  useEffect(() => {
    carregarCategorias()
    carregarTamanhos()
    carregarCores()
    if (abaAtiva === "produtos" || abaAtiva === "geral") carregarProdutos()
    if (abaAtiva === "clientes" || abaAtiva === "geral") carregarClientes()
    if (abaAtiva === "pedidos" || abaAtiva === "geral") carregarPedidos()
    if (abaAtiva === "geral" || abaAtiva === "config") carregarResumo()
  }, [abaAtiva])

  useEffect(() => {
    fetch("/api/admin/conta")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.nome) setNomeAdmin(d.nome)
        if (d?.email) setEmailAdmin(d.email)
      })
      .catch(() => undefined)
  }, [])

  const carregarResumo = async () => {
    try {
      const res = await fetch("/api/admin/resumo")
      if (res.ok) setResumo(await res.json())
    } catch (e) {
      console.error("Erro ao carregar resumo:", e)
    }
  }

  const handleMudarAba = (aba: typeof abaAtiva) => {
    setAbaAtiva(aba)
    setSidebarAberta(false)
  }

  const handleAbrirNovoProduto = () => {
    setProdutoEditando(null)
    setFormNome("")
    setFormDesc("")
    setFormPreco("")
    setFormPrecoPromocional("")
    setFormEstoqueManual("0")
    setFormImagens([])
    setNovaUrlImagem("")
    setFormTamanhos([])
    setFormEstoquePorTamanho({})
    setFormCores([])
    setFormEstoquePorCor({})
    setFormEstoquePorCorLegado({})
    setMatrizEstoqueAlterada(false)
    setFormImagensPorCor({})
    setTamanhoManualInput("")
    setCorManualInput("")
    setFormGenero("masculino")
    setFormCategoria(categorias[0]?.value || "CONJUNTOS")
    setFormFaixaEtaria(["0-1"])
    setFormEstacao("")
    setFormLocalCard("HOME_DESTAQUE")
    setModalProduto(true)
  }

  const handleAbrirEditarProduto = (prod: Produto) => {
    setProdutoEditando(prod)
    setFormNome(prod.nome || "")
    setFormDesc(prod.descricao || "")
    setFormPreco(prod.preco !== undefined && prod.preco !== null ? prod.preco.toString() : "")
    setFormPrecoPromocional(prod.precoPromocional !== undefined && prod.precoPromocional !== null ? prod.precoPromocional.toString() : "")
    setFormEstoqueManual(prod.estoque !== undefined && prod.estoque !== null ? prod.estoque.toString() : "0")
    
    let imgs: string[] = []
    if (prod.imagens && prod.imagens.length > 0) {
      imgs = [...prod.imagens]
    } else if (prod.imagemUrl) {
      imgs = [prod.imagemUrl]
    }
    setFormImagens(imgs)
    setNovaUrlImagem("")
    setTamanhoManualInput("")
    setCorManualInput("")

    setFormTamanhos(prod.tamanhos || [])
    setFormCores(prod.cores || [])
    setFormGenero(prod.genero || "masculino")
    
    let catValor = ""
    if (typeof prod.categoria === "object" && prod.categoria !== null) {
      catValor = prod.categoria.nome || prod.categoria.value || prod.categoria.label || prod.categoria.id || ""
    } else if (typeof prod.categoria === "string") {
      catValor = prod.categoria
    } else if (prod.categoriaNome) {
      catValor = prod.categoriaNome
    } else if (prod.categoriaId) {
      catValor = prod.categoriaId
    }

    const catExiste = categorias.find((c) => c.value === catValor || c.label === catValor)
    setFormCategoria(catExiste ? catExiste.value : catValor || categorias[0]?.value || "CONJUNTOS")

    setFormFaixaEtaria(normalizarFaixasEtarias(prod.faixaEtaria).length > 0 ? normalizarFaixasEtarias(prod.faixaEtaria) : ["0-1"]) 
    const estacaoProduto = String(prod.estacao ?? "").trim().toLowerCase()
    setFormEstacao(
      estacaoProduto === "inverno" || estacaoProduto === "verao"
        ? estacaoProduto
        : ""
    )
    setFormLocalCard(prod.localCard || "HOME_DESTAQUE")

    // Nunca distribua o estoque total artificialmente.
    // Os valores abaixo devem vir diretamente do Tiny ou do cadastro manual.
    setFormEstoquePorTamanho(
      prod.estoquePorTamanho ? { ...prod.estoquePorTamanho } : {}
    )

    const estoqueCorBruto =
      prod.estoquePorCor && typeof prod.estoquePorCor === "object"
        ? prod.estoquePorCor
        : {}

    const matrizCarregada: Record<string, Record<string, number>> = {}
    const legadoCarregado: Record<string, number> = {}
    let encontrouMatriz = false

    Object.entries(estoqueCorBruto).forEach(([cor, valor]) => {
      if (valor && typeof valor === "object" && !Array.isArray(valor)) {
        const linha: Record<string, number> = {}
        Object.entries(valor as Record<string, any>).forEach(([tam, qtd]) => {
          linha[tam] = Math.max(0, Number(qtd) || 0)
        })
        matrizCarregada[cor] = linha
        encontrouMatriz = true
      } else {
        legadoCarregado[cor] = Math.max(0, Number(valor) || 0)
      }
    })

    const matrizCompleta: Record<string, Record<string, number>> = {}
    ;(prod.cores || []).forEach((cor) => {
      matrizCompleta[cor] = {}
      ;(prod.tamanhos || []).forEach((tam) => {
        matrizCompleta[cor][tam] = matrizCarregada[cor]?.[tam] ?? 0
      })
    })

    setFormEstoquePorCor(matrizCompleta)
    setFormEstoquePorCorLegado(legadoCarregado)
    setMatrizEstoqueAlterada(encontrouMatriz)

    // Recupera as fotos específicas das cores.
    // Aceita tanto { "Azul": "url" } quanto
    // o formato { "Azul": { imagemUrl: "url" } }.
    const imagensPorCor =
      prod.coresDetalhes && typeof prod.coresDetalhes === "object"
        ? Object.entries(prod.coresDetalhes).reduce((acc, [cor, valor]) => {
            if (typeof valor === "string" && valor.trim()) {
              acc[cor] = valor
            } else if (valor && typeof valor === "object" && "imagemUrl" in valor) {
              const imagemUrl = String((valor as any).imagemUrl || "").trim()
              if (imagemUrl) acc[cor] = imagemUrl
            }
            return acc
          }, {} as Record<string, string>)
        : {}

    setFormImagensPorCor(imagensPorCor)

    setModalProduto(true)
  }

  const handleSalvarProduto = async (e: React.FormEvent) => {
    e.preventDefault()
    if (salvandoProduto) return

    setSalvandoProduto(true)

    const url = produtoEditando
      ? `/api/admin/produtos/${produtoEditando.id}`
      : "/api/admin/produtos"
    const method = produtoEditando ? "PUT" : "POST"

    const precoParsed = parseFloat(String(formPreco).replace(",", "."))
    const precoPromocionalParsed = formPrecoPromocional
      ? parseFloat(String(formPrecoPromocional).replace(",", "."))
      : null

    const estoqueFinal =
      formTamanhos.length > 0 || formCores.length > 0
        ? totalEstoqueCalculado
        : parseInt(formEstoqueManual, 10) || 0

    try {
      // Compacta também imagens antigas que já estavam salvas em Base64.
      // URLs comuns permanecem intactas.
      const imagensCompactadas: string[] = []

      for (const imagem of formImagens) {
        if (!imagem) continue
        imagensCompactadas.push(await comprimirImagemFonte(imagem))
      }

      const imagensPorCorCompactadas: Record<string, string> = {}

      for (const [cor, imagem] of Object.entries(formImagensPorCor)) {
        if (!imagem) continue
        imagensPorCorCompactadas[cor] = await comprimirImagemFonte(imagem)
      }

      const totalBytesImagens =
        imagensCompactadas.reduce(
          (total, imagem) => total + tamanhoAproximadoDataUrl(imagem),
          0
        ) +
        Object.values(imagensPorCorCompactadas).reduce(
          (total, imagem) => total + tamanhoAproximadoDataUrl(imagem),
          0
        )

      if (totalBytesImagens > MAX_BYTES_TOTAL_IMAGENS) {
        throw new Error(
          "As fotos deste produto ainda ficaram muito pesadas. Remova uma ou duas imagens e tente salvar novamente."
        )
      }

      const imagemPrincipal = imagensCompactadas[0] || ""

      const payload = {
        ...(produtoEditando?.id ? { id: produtoEditando.id } : {}),
        nome: formNome.trim(),
        descricao: formDesc,
        preco: isNaN(precoParsed) ? 0 : precoParsed,
        precoPromocional:
          precoPromocionalParsed !== null && !isNaN(precoPromocionalParsed)
            ? precoPromocionalParsed
            : null,
        imagemUrl: imagemPrincipal,
        imagens: imagensCompactadas,
        estoque: estoqueFinal,
        tamanhos: formTamanhos,
        estoquePorTamanho: estoquePorTamanhoFinal,
        cores: formCores,
        estoquePorCor: estoquePorCorFinal,
        coresDetalhes: imagensPorCorCompactadas,
        genero: formGenero,
        // No schema atual, a FK do produto é Produto.categoriaNome.
        categoriaNome: formCategoria,
        categoriaId: formCategoria,
        faixaEtaria: formFaixaEtaria.join(","),
        estacao: formEstacao || null,
        localCard: formLocalCard,
      }

      const corpo = JSON.stringify(payload)

      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 45000)

      let res: Response

      try {
        res = await fetch(url, {
          method,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: corpo,
          cache: "no-store",
          signal: controller.signal,
        })
      } finally {
        window.clearTimeout(timeout)
      }

      const respostaTexto = await res.text()
      let data: any = {}

      if (respostaTexto) {
        try {
          data = JSON.parse(respostaTexto)
        } catch {
          data = { message: respostaTexto }
        }
      }

      if (!res.ok) {
        const detalhe =
          data?.erro ||
          data?.error ||
          data?.message ||
          `Erro HTTP ${res.status}`

        throw new Error(`Não foi possível salvar o produto. ${detalhe}`)
      }

      setModalProduto(false)
      setProdutoEditando(null)
      exibirToast(
        produtoEditando
          ? "Produto atualizado com sucesso!"
          : "Produto cadastrado com sucesso!"
      )
      carregarProdutos()
    } catch (err) {
      console.error("Erro de conexão ao salvar produto:", err)

      if (err instanceof DOMException && err.name === "AbortError") {
        alert(
          "O celular demorou demais para concluir o envio. Verifique a conexão e tente novamente."
        )
      } else {
        alert(
          err instanceof Error
            ? err.message
            : "Erro de conexão ao salvar produto."
        )
      }
    } finally {
      setSalvandoProduto(false)
    }
  }

  const handleConfirmarExclusao = async () => {
    if (!produtoParaExcluir) return
    setDeletandoProduto(true)
    try {
      const res = await fetch(`/api/admin/produtos/${produtoParaExcluir.id}`, { method: "DELETE" })
      if (res.ok) {
        setProdutoParaExcluir(null)
        exibirToast("Produto excluído com sucesso!")
        carregarProdutos()
      } else {
        alert("Erro ao excluir produto.")
      }
    } catch (err) {
      console.error(err)
    } finally {
      setDeletandoProduto(false)
    }
  }

  const handleConfirmarExclusaoCliente = async () => {
    if (!clienteParaExcluir) return
    setDeletandoCliente(true)
    try {
      const res = await fetch(`/api/admin/clientes/${clienteParaExcluir.id}`, { method: "DELETE" })
      if (res.ok) {
        setClienteParaExcluir(null)
        exibirToast("Conta de cliente excluída!")
        carregarClientes()
      } else {
        alert("Erro ao excluir cliente.")
      }
    } catch (err) {
      console.error(err)
    } finally {
      setDeletandoCliente(false)
    }
  }

  const handleConfirmarExclusaoPedido = async () => {
    if (!pedidoParaExcluir) return
    setDeletandoPedido(true)
    try {
      const res = await fetch(`/api/admin/pedidos/${pedidoParaExcluir.id}`, { method: "DELETE" })
      if (res.ok) {
        setPedidoParaExcluir(null)
        exibirToast("Venda excluída e estoque estornado!")
        carregarPedidos()
        carregarProdutos()
      } else {
        const data = await res.json().catch(() => ({}))
        alert(data.error || "Erro ao excluir o pedido.")
      }
    } catch (err) {
      console.error("Erro ao excluir venda:", err)
      alert("Erro ao tentar excluir a venda.")
    } finally {
      setDeletandoPedido(false)
    }
  }

  const handleMudarStatusPedido = async (id: string, novoStatus: string) => {
    setAtualizandoStatus(id)
    try {
      const res = await fetch(`/api/admin/pedidos/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus }),
      })

      if (res.ok) {
        exibirToast(`Status do pedido alterado para ${novoStatus}!`)
        carregarPedidos()
      } else {
        alert("Erro ao alterar status do pedido.")
      }
    } catch (err) {
      console.error("Erro ao alterar status:", err)
    } finally {
      setAtualizandoStatus(null)
    }
  }

  const handleLogout = async () => {
    setSaindo(true)
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" })
      window.location.href = `/${window.location.pathname.split("/")[1]}/login`
    } catch (error) {
      console.error("Erro ao deslogar admin:", error)
      setSaindo(false)
    }
  }

  // ---------- Indicadores e filtros rápidos ----------
  const temFoto = (p: Produto) => [p.imagemUrl, ...(p.imagens || [])].some(imagemValida)
  const estoqueDe = (p: Produto) => Number(p.estoque) || 0
  const semCategoria = (p: Produto) => {
    const cat =
      p.categoriaNome ||
      (typeof p.categoria === "object" && p.categoria !== null ? p.categoria.nome || p.categoria.label || p.categoria.value : p.categoria) ||
      p.categoriaId
    return !cat || /sem categoria/i.test(String(cat))
  }
  const naHome = (p: Produto) => ["HOME_DESTAQUE", "HOME_NOVIDADES", "HOME_PROMOCOES"].includes(p.localCard || "")

  const contagemProdutos: Record<FiltroProduto, number> = {
    todos: produtos.length,
    "sem-foto": produtos.filter((p) => !temFoto(p)).length,
    esgotados: produtos.filter((p) => estoqueDe(p) <= 0).length,
    "estoque-baixo": produtos.filter((p) => estoqueDe(p) > 0 && estoqueDe(p) <= 3).length,
    "sem-categoria": produtos.filter(semCategoria).length,
    "na-home": produtos.filter(naHome).length,
  }

  const produtosFiltrados = produtos.filter((p) => {
    const termo = buscaProduto.trim().toLowerCase()
    if (termo && !(p.nome || "").toLowerCase().includes(termo) && !String(p.id).includes(termo)) return false
    switch (filtroProduto) {
      case "sem-foto": return !temFoto(p)
      case "esgotados": return estoqueDe(p) <= 0
      case "estoque-baixo": return estoqueDe(p) > 0 && estoqueDe(p) <= 3
      case "sem-categoria": return semCategoria(p)
      case "na-home": return naHome(p)
      default: return true
    }
  })
  const clientesFiltrados = clientes.filter(
    (c) => (c.nome || "").toLowerCase().includes(buscaCliente.toLowerCase()) || (c.email || "").toLowerCase().includes(buscaCliente.toLowerCase())
  )
  const contagemStatus: Record<string, number> = { TODOS: pedidos.length }
  for (const p of pedidos) contagemStatus[p.status] = (contagemStatus[p.status] || 0) + 1

  const pedidosFiltrados = pedidos.filter((p) => {
    if (filtroStatusPedido !== "TODOS" && p.status !== filtroStatusPedido) return false
    const termo = buscaPedido.trim().toLowerCase()
    if (!termo) return true
    return (
      p.id.toLowerCase().includes(termo) ||
      (p.cliente?.nome || "").toLowerCase().includes(termo) ||
      (p.cliente?.email || "").toLowerCase().includes(termo)
    )
  })

  // Venda = pedido que já teve o pagamento confirmado
  const pedidosPagos = pedidos.filter((p) => ["PAGO", "ENVIADO", "ENTREGUE"].includes(p.status))
  const totalVendas = pedidosPagos.reduce((acc, p) => acc + (p.total || 0), 0)
  const agora = new Date()
  const pagosNoMes = pedidosPagos.filter((p) => {
    const d = new Date(p.createdAt)
    return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear()
  })
  const vendasMes = pagosNoMes.reduce((acc, p) => acc + (p.total || 0), 0)
  const ticketMedio = pedidosPagos.length > 0 ? totalVendas / pedidosPagos.length : 0
  const pedidosParaEnviar = pedidos.filter((p) => p.status === "PAGO")
  const pedidosComErroTiny = pedidos.filter((p) => (p.itens || []).some((i) => i.tinyEstoqueErro))

  // Mais vendidos (pelos pedidos pagos)
  const maisVendidos = Object.values(
    pedidosPagos.flatMap((p) => p.itens || []).reduce<Record<string, { nome: string; qtd: number }>>((acc, i) => {
      const nome = i.produto?.nome || "Produto"
      acc[nome] = { nome, qtd: (acc[nome]?.qtd || 0) + (Number(i.quantidade) || 0) }
      return acc
    }, {})
  )
    .sort((a, b) => b.qtd - a.qtd)
    .slice(0, 5)

  const obterLabelCategoria = (prod: Produto) => {
    let catVal = ""
    let catLabel = ""

    if (typeof prod.categoria === "object" && prod.categoria !== null) {
      catVal = prod.categoria.nome || prod.categoria.value || prod.categoria.label || prod.categoria.id || ""
      catLabel = prod.categoria.nome || prod.categoria.label || catVal
    } else if (typeof prod.categoria === "string") {
      catVal = prod.categoria
      catLabel = prod.categoria
    } else if (prod.categoriaNome) {
      catVal = prod.categoriaNome
      catLabel = prod.categoriaNome
    } else if (prod.categoriaId) {
      catVal = prod.categoriaId
      catLabel = prod.categoriaId
    }

    const enc = categorias.find((c) => c.value === catVal || c.label === catLabel || c.value === prod.categoriaId)
    return enc ? enc.label : catLabel || catVal || "Sem Categoria"
  }

  // Selo da atualização automática (fica no lugar dos antigos botões de sincronizar)
  const SeloRotina = () => {
    const st = rotina?.status
    const agendado = rotina?.agendamento?.ativo
    const desconectado = rotina?.tinyConectado === false
    const problema = !rotina
      ? null
      : desconectado
      ? "Tiny desconectado: reconecte em Configurações."
      : !agendado
      ? (rotina.agendamento as any).motivo
      : null
    const texto = !rotina
      ? "Verificando atualização automática…"
      : desconectado
      ? "Tiny desconectado"
      : !agendado && !st
      ? "Atualização automática não ativada"
      : st
      ? `Estoque automático · atualizado ${haQuanto(st.em)}`
      : "Estoque automático · aguardando 1ª rodada"
    const ok = Boolean(rotina) && !problema
    return (
      <button
        type="button"
        onClick={() => handleMudarAba("config")}
        title={problema || "Veja os detalhes em Configurações"}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${
          ok
            ? "border-emerald-200 escuro:border-emerald-500/30 bg-emerald-50 escuro:bg-emerald-500/15 text-emerald-800 escuro:text-emerald-300"
            : "border-amber-200 escuro:border-amber-500/30 bg-amber-50 escuro:bg-amber-500/15 text-amber-900 escuro:text-amber-200"
        }`}
      >
        <span className="relative flex h-2.5 w-2.5">
          {ok && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${ok ? "bg-emerald-500" : "bg-amber-500"}`} />
        </span>
        {texto}
      </button>
    )
  }

  const ABAS: { id: typeof abaAtiva; rotulo: string; icone: any; contador?: number }[] = [
    { id: "geral", rotulo: "Visão geral", icone: LayoutDashboard },
    { id: "pedidos", rotulo: "Pedidos", icone: ShoppingBag, contador: pedidosParaEnviar.length },
    { id: "produtos", rotulo: "Produtos", icone: Package },
    { id: "clientes", rotulo: "Clientes", icone: Users },
    { id: "config", rotulo: "Configurações", icone: Settings },
    { id: "conta", rotulo: "Minha conta", icone: UserCheck },
  ]

  const STATUS_PEDIDO: Record<string, { rotulo: string; classe: string }> = {
    PENDENTE: { rotulo: "Aguardando pagamento", classe: "bg-amber-50 escuro:bg-amber-500/15 text-amber-800 escuro:text-amber-300 border-amber-200 escuro:border-amber-500/30" },
    PAGO: { rotulo: "Pago · separar e enviar", classe: "bg-emerald-50 escuro:bg-emerald-500/15 text-emerald-800 escuro:text-emerald-300 border-emerald-200 escuro:border-emerald-500/30" },
    ENVIADO: { rotulo: "Enviado", classe: "bg-sky-50 escuro:bg-sky-500/15 text-sky-800 escuro:text-sky-300 border-sky-200 escuro:border-sky-500/30" },
    ENTREGUE: { rotulo: "Entregue", classe: "bg-violet-50 escuro:bg-violet-500/15 text-violet-800 escuro:text-violet-300 border-violet-200 escuro:border-violet-500/30" },
    CANCELADO: { rotulo: "Cancelado", classe: "bg-rose-50 escuro:bg-rose-500/15 text-rose-800 escuro:text-rose-300 border-rose-200 escuro:border-rose-500/30" },
  }

  const linkWhatsApp = (telefone?: string | null, texto = "") => {
    const numero = String(telefone || "").replace(/\D/g, "")
    if (numero.length < 10) return null
    const completo = numero.startsWith("55") ? numero : `55${numero}`
    return `https://wa.me/${completo}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`
  }

  const cartao = "rounded-3xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828]"
  const botaoContorno =
    "inline-flex items-center justify-center gap-2 rounded-full border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] px-4 py-2.5 text-sm font-semibold text-tinta escuro:text-[#f1ecf8] transition hover:border-rosa hover:text-rosa-forte escuro:hover:text-[#ff7fae] disabled:opacity-50"

  return (
    <div style={{ colorScheme: temaEscuro ? "dark" : "light" }} className={`${temaEscuro ? "tema-escuro " : ""}fixed inset-0 z-[999] flex h-screen w-screen flex-col overflow-hidden bg-[#faf7fc] escuro:bg-[#120f1a] font-sans text-tinta escuro:text-[#f1ecf8] md:flex-row`}>

      {/* TOAST */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed right-5 top-5 z-[200] flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-2xl animate-surgir ${
            toastMessage.type === "error" ? "bg-[#a3123f]" : "bg-[#1f7a4d]"
          }`}
        >
          {toastMessage.type === "error" ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* TOPO (celular) */}
      <header className="z-30 flex shrink-0 items-center justify-between border-b border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <Logo tamanho="sm" />
          <span className="rounded-full bg-tinta escuro:bg-rosa-forte px-2 py-0.5 text-[10px] font-bold text-white">Admin</span>
        </div>
        <div className="flex items-center gap-2">
        <button
                type="button"
                onClick={alternarSom}
                aria-pressed={somAtivo}
                aria-label={somAtivo ? "Desligar som de nova venda" : "Ligar som de nova venda"}
                title={somAtivo ? "Som de nova venda: ligado" : "Som de nova venda: desligado"}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition active:scale-90  ${
                  temaEscuro ? "border-[#372f47] bg-[#2a2438]" : "border-linha bg-[#faf7fc]"
                } ${somAtivo ? (temaEscuro ? "text-[#ffd54f]" : "text-rosa-forte") : "text-tinta-suave escuro:text-[#b6adc8]"}`}
              >
                {somAtivo ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
              </button>
        <BotaoTema escuro={temaEscuro} onAlternar={alternarTema} />
        <button
          type="button"
          onClick={() => setSidebarAberta(!sidebarAberta)}
          className="rounded-full border border-linha escuro:border-[#372f47] p-2 text-tinta escuro:text-[#f1ecf8]"
          aria-label="Abrir menu"
        >
          {sidebarAberta ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        </div>
      </header>

      {sidebarAberta && (
        <div className="fixed inset-0 z-40 bg-tinta/40 escuro:bg-rosa-forte/40 backdrop-blur-sm md:hidden" onClick={() => setSidebarAberta(false)} />
      )}

      {/* MENU LATERAL */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] p-5 transition-transform duration-300 md:relative md:z-auto ${
          sidebarAberta ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="space-y-7">
          <div className="hidden space-y-1.5 md:block">
            <Logo tamanho="md" />
            <div className="flex items-center justify-between gap-2">
              <p className="pl-0.5 text-xs font-semibold text-tinta-suave escuro:text-[#b6adc8]">Painel da loja</p>
              <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={alternarSom}
                aria-pressed={somAtivo}
                aria-label={somAtivo ? "Desligar som de nova venda" : "Ligar som de nova venda"}
                title={somAtivo ? "Som de nova venda: ligado" : "Som de nova venda: desligado"}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition active:scale-90  ${
                  temaEscuro ? "border-[#372f47] bg-[#2a2438]" : "border-linha bg-[#faf7fc]"
                } ${somAtivo ? (temaEscuro ? "text-[#ffd54f]" : "text-rosa-forte") : "text-tinta-suave escuro:text-[#b6adc8]"}`}
              >
                {somAtivo ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
              </button>
              <BotaoTema escuro={temaEscuro} onAlternar={alternarTema} />
              </div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Seções do painel">
            {ABAS.map(({ id, rotulo, icone: Icone, contador }) => {
              const ativa = abaAtiva === id
              return (
                <button
                  key={id}
                  type="button"
                  data-aba={id}
                  onClick={() => handleMudarAba(id)}
                  aria-current={ativa ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                    ativa ? "bg-tinta escuro:bg-rosa-forte text-white shadow-md" : "text-tinta-suave escuro:text-[#b6adc8] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] hover:text-rosa-forte escuro:hover:text-[#ff7fae]"
                  }`}
                >
                  <Icone className="h-[18px] w-[18px]" />
                  <span className="flex-1 text-left">{rotulo}</span>
                  {contador ? (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${ativa ? "bg-rosa text-tinta escuro:text-[#f1ecf8]" : "bg-rosa-forte text-white"}`}>
                      {contador}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-6">
          <a href="/" target="_blank" rel="noopener noreferrer" className={`${botaoContorno} w-full`}>
            <Store className="h-4 w-4" /> Ver a loja <ExternalLink className="h-3.5 w-3.5 opacity-60" />
          </a>
          <button
            type="button"
            onClick={handleLogout}
            disabled={saindo}
            className="flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-tinta-suave escuro:text-[#b6adc8] transition hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] hover:text-rosa-forte escuro:hover:text-[#ff7fae] disabled:opacity-50"
          >
            {saindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            Sair
          </button>
        </div>
      </aside>

      {/* CONTEÚDO */}
      <main className="h-full flex-1 overflow-y-auto p-4 md:p-8">

        {/* Avisos de som e notificação de vendas */}
        {((somAtivo && !somLiberado) || notificacoes === "pedir") && (
          <div className="mx-auto mb-5 flex max-w-6xl flex-col gap-2 sm:flex-row">
            {somAtivo && !somLiberado && (
              <button
                type="button"
                onClick={() => {
                  liberarSons()
                  setTimeout(() => {
                    if (audioLiberado()) tocarSomNovaVenda()
                  }, 120)
                }}
                className="flex flex-1 items-center gap-3 rounded-2xl border border-amber-200 escuro:border-amber-500/30 bg-amber-50 escuro:bg-amber-500/15 px-4 py-3 text-left text-sm font-semibold text-amber-900 escuro:text-amber-200 transition hover:brightness-95"
              >
                <BellOff className="h-5 w-5 shrink-0" />
                <span className="flex-1">Som das vendas pausado pelo navegador. <u>Clique aqui para ativar</u> (toca um teste).</span>
              </button>
            )}
            {notificacoes === "pedir" && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await pedirPermissaoNotificacao()
                  setNotificacoes(ok ? "ativas" : notificacoesPermitidas() ? "ativas" : "bloqueadas")
                  if (ok) notificarSistema("✅ Avisos de venda ativados", "Você será avisado aqui mesmo com o painel minimizado.")
                }}
                className="flex flex-1 items-center gap-3 rounded-2xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] px-4 py-3 text-left text-sm font-semibold transition hover:border-rosa"
              >
                <Bell className="h-5 w-5 shrink-0 text-rosa-forte escuro:text-[#ff7fae]" />
                <span className="flex-1">Receber vendas como <u>notificação do Windows</u> (funciona com o painel minimizado)</span>
              </button>
            )}
          </div>
        )}

        {/* ===================== VISÃO GERAL ===================== */}
        {abaAtiva === "geral" && (
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-2xl font-bold md:text-3xl">
                  Olá, {String(nomeAdmin || "Admin").split(" ")[0]}! 👋
                </h1>
                <p className="mt-1 text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  {agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} · resumo da loja
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SeloRotina />
                <button
                  type="button"
                  onClick={() => {
                    carregarProdutos()
                    carregarClientes()
                    carregarPedidos()
                    carregarResumo()
                    exibirToast("Dados atualizados!")
                  }}
                  className={botaoContorno}
                  title="Atualizar dados"
                >
                  <RefreshCw className="h-4 w-4" /> Atualizar
                </button>
              </div>
            </div>

            {/* Números principais */}
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              {[
                { rotulo: "Vendas no mês", valor: formatarMoeda(vendasMes), detalhe: `${pagosNoMes.length} pedido(s) pago(s)`, icone: TrendingUp, cor: "bg-[#e3f4e4] escuro:bg-[#15301c] text-[#2e7d32]" },
                { rotulo: "Para enviar", valor: String(pedidosParaEnviar.length), detalhe: "pedidos pagos aguardando envio", icone: Truck, cor: "bg-[#fde4ee] escuro:bg-[#3d1b2d] text-rosa-forte escuro:text-[#ff7fae]", acao: () => { setFiltroStatusPedido("PAGO"); handleMudarAba("pedidos") } },
                { rotulo: "Ticket médio", valor: formatarMoeda(ticketMedio), detalhe: `vendas totais ${formatarMoeda(totalVendas)}`, icone: ShoppingBag, cor: "bg-[#ede5f8] escuro:bg-[#2c2342] text-lilas-forte escuro:text-[#c9b0ff]" },
                { rotulo: "Clientes", valor: String(clientes.length), detalhe: "cadastrados na loja", icone: Users, cor: "bg-[#dff3fd] escuro:bg-[#142a3b] text-ceu-forte escuro:text-[#86d0f7]" },
              ].map((c) => (
                <button
                  key={c.rotulo}
                  type="button"
                  onClick={c.acao}
                  disabled={!c.acao}
                  className={`${cartao} p-4 text-left transition md:p-5 ${c.acao ? "hover:-translate-y-0.5 hover:shadow-md" : "cursor-default"}`}
                >
                  <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-2xl ${c.cor}`}>
                    <c.icone className="h-5 w-5" />
                  </span>
                  <span className="block text-xs font-semibold text-tinta-suave escuro:text-[#b6adc8]">{c.rotulo}</span>
                  <span className="mt-0.5 block text-xl font-extrabold md:text-2xl">{c.valor}</span>
                  <span className="mt-1 block text-[11px] text-tinta-suave escuro:text-[#b6adc8]">{c.detalhe}</span>
                </button>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
              {/* Precisa de atenção */}
              <section className={`${cartao} p-5 md:p-6`}>
                <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
                  <AlertCircle className="h-5 w-5 text-rosa-forte escuro:text-[#ff7fae]" /> Precisa de atenção
                </h2>
                <ul className="space-y-2">
                  {[
                    { n: pedidosParaEnviar.length, texto: "pedido(s) pago(s) para separar e enviar", icone: Truck, ir: () => { setFiltroStatusPedido("PAGO"); handleMudarAba("pedidos") } },
                    { n: contagemProdutos["sem-foto"], texto: "produto(s) sem foto na loja", icone: ImageOff, ir: () => { setFiltroProduto("sem-foto"); handleMudarAba("produtos") } },
                    { n: contagemProdutos.esgotados, texto: "produto(s) esgotado(s)", icone: PackageX, ir: () => { setFiltroProduto("esgotados"); handleMudarAba("produtos") } },
                    { n: contagemProdutos["estoque-baixo"], texto: "produto(s) com 3 unidades ou menos", icone: Package, ir: () => { setFiltroProduto("estoque-baixo"); handleMudarAba("produtos") } },
                    { n: contagemProdutos["sem-categoria"], texto: "produto(s) sem categoria", icone: Tag, ir: () => { setFiltroProduto("sem-categoria"); handleMudarAba("produtos") } },
                    { n: (resumo?.tiny.movimentosPendentes || 0) + pedidosComErroTiny.length, texto: "baixa(s) de estoque com falha no Tiny", icone: AlertTriangle, ir: () => handleMudarAba("pedidos") },
                    { n: resumo?.avisosPendentes || 0, texto: "cliente(s) esperando o Avise-me", icone: Bell },
                  ]
                    .filter((i) => i.n > 0)
                    .map((i) => (
                      <li key={i.texto}>
                        <button
                          type="button"
                          onClick={i.ir}
                          disabled={!i.ir}
                          className="flex w-full items-center gap-3 rounded-2xl bg-[#faf7fc] escuro:bg-[#120f1a] px-4 py-3 text-left text-sm transition hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] disabled:cursor-default disabled:hover:bg-[#faf7fc] escuro:disabled:hover:bg-[#120f1a]"
                        >
                          <i.icone className="h-4 w-4 shrink-0 text-tinta-suave escuro:text-[#b6adc8]" />
                          <span className="flex-1">
                            <strong className="font-extrabold">{i.n}</strong> {i.texto}
                          </span>
                          {i.ir && <ChevronRight className="h-4 w-4 text-tinta-suave escuro:text-[#b6adc8]" />}
                        </button>
                      </li>
                    ))}
                </ul>
                {resumo && !resumo.tiny.conectado && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 escuro:border-amber-500/30 bg-amber-50 escuro:bg-amber-500/15 px-4 py-3 text-sm text-amber-900 escuro:text-amber-300">
                    <span>O Tiny está desconectado: o estoque ao vivo não está atualizando.</span>
                    <button type="button" onClick={() => { window.location.href = "/api/tiny/oauth" }} className="font-bold underline">
                      Conectar agora
                    </button>
                  </div>
                )}
              </section>

              {/* Avise-me + mais vendidos */}
              <section className={`${cartao} space-y-5 p-5 md:p-6`}>
                <div>
                  <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
                    <Star className="h-5 w-5 text-[#e0a800]" /> Mais vendidos
                  </h2>
                  {maisVendidos.length === 0 ? (
                    <p className="text-sm text-tinta-suave escuro:text-[#b6adc8]">Ainda não há vendas pagas.</p>
                  ) : (
                    <ol className="space-y-2 text-sm">
                      {maisVendidos.map((m, i) => (
                        <li key={m.nome} className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#fdf0f6] escuro:bg-[#3a1d2c] text-xs font-bold text-rosa-forte escuro:text-[#ff7fae]">{i + 1}</span>
                          <span className="flex-1 truncate">{formatarNomeProduto(m.nome)}</span>
                          <span className="font-bold">{m.qtd} un.</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <div className="border-t border-linha escuro:border-[#372f47] pt-5">
                  <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
                    <Bell className="h-5 w-5 text-lilas-forte escuro:text-[#c9b0ff]" /> Mais pedidos no Avise-me
                  </h2>
                  {!resumo || resumo.maisPedidosNoAviseMe.length === 0 ? (
                    <p className="text-sm text-tinta-suave escuro:text-[#b6adc8]">Nenhum cliente esperando reposição.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {resumo.maisPedidosNoAviseMe.map((a) => (
                        <li key={a.produtoId} className="flex items-center gap-3">
                          <span className="flex-1 truncate">{formatarNomeProduto(a.nome)}</span>
                          <span className="rounded-full bg-[#ede5f8] escuro:bg-[#2c2342] px-2.5 py-0.5 text-xs font-bold text-lilas-forte escuro:text-[#c9b0ff]">{a.pedidos} pedido(s)</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* Últimos pedidos */}
            <section className={`${cartao} p-5 md:p-6`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <Clock className="h-5 w-5 text-ceu-forte escuro:text-[#86d0f7]" /> Últimos pedidos
                </h2>
                <button type="button" onClick={() => handleMudarAba("pedidos")} className="text-sm font-bold text-rosa-forte escuro:text-[#ff7fae] hover:underline">
                  Ver todos
                </button>
              </div>
              {pedidos.length === 0 ? (
                <p className="text-sm text-tinta-suave escuro:text-[#b6adc8]">Nenhum pedido ainda. Assim que alguém comprar, ele aparece aqui.</p>
              ) : (
                <ul className="divide-y divide-linha escuro:divide-[#372f47]">
                  {pedidos.slice(0, 5).map((ped) => (
                    <li key={ped.id}>
                      <button type="button" onClick={() => setPedidoDetalhes(ped)} className="flex w-full items-center gap-3 py-3 text-left text-sm hover:text-rosa-forte escuro:hover:text-[#ff7fae]">
                        <span className="flex-1 truncate font-semibold">{ped.cliente?.nome || "Cliente"}</span>
                        <span className="hidden text-tinta-suave escuro:text-[#b6adc8] sm:inline">{new Date(ped.createdAt).toLocaleDateString("pt-BR")}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STATUS_PEDIDO[ped.status]?.classe || ""}`}>
                          {STATUS_PEDIDO[ped.status]?.rotulo.split(" ·")[0] || ped.status}
                        </span>
                        <span className="w-24 text-right font-bold">{formatarMoeda(ped.total)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ===================== PRODUTOS ===================== */}
        {abaAtiva === "produtos" && (
          <div className="mx-auto max-w-6xl space-y-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <h1 className="text-2xl font-bold md:text-3xl">Produtos</h1>
                <p className="mt-1 max-w-xl text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  O estoque vem do Tiny e é atualizado sozinho. Produtos novos do Tiny entram automaticamente todo dia de madrugada.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SeloRotina />
                <button type="button" onClick={handleAbrirNovoProduto} className="btn-primario !py-2.5 !text-sm">
                  <Plus className="h-4 w-4" /> Novo produto
                </button>
              </div>
            </div>

            {/* Filtros rápidos */}
            <div className="sem-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              {([
                ["todos", "Todos"],
                ["sem-foto", "Sem foto"],
                ["esgotados", "Esgotados"],
                ["estoque-baixo", "Estoque baixo"],
                ["sem-categoria", "Sem categoria"],
                ["na-home", "Na página inicial"],
              ] as [FiltroProduto, string][]).map(([valor, rotulo]) => {
                const ativo = filtroProduto === valor
                return (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setFiltroProduto(valor)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      ativo ? "border-tinta escuro:border-[#f1ecf8] bg-tinta escuro:bg-rosa-forte text-white" : "border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] text-tinta escuro:text-[#f1ecf8] hover:border-rosa"
                    }`}
                  >
                    {rotulo}
                    <span className={`ml-1.5 text-xs ${ativo ? "text-white/70" : "text-tinta-suave escuro:text-[#b6adc8]"}`}>{contagemProdutos[valor]}</span>
                  </button>
                )
              })}
            </div>

            <div className={`${cartao} overflow-hidden`}>
              <div className="border-b border-linha escuro:border-[#372f47] p-3 md:p-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave escuro:text-[#b6adc8]" />
                  <input
                    type="text"
                    value={buscaProduto}
                    onChange={(e) => setBuscaProduto(e.target.value)}
                    placeholder="Buscar pelo nome ou código do produto…"
                    className="h-11 w-full rounded-full border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] pl-11 pr-4 text-sm placeholder:text-tinta-suave/70 escuro:placeholder:text-[#b6adc8]/70 focus:border-rosa focus:bg-white escuro:focus:bg-[#1c1828] focus:outline-none"
                  />
                </div>
              </div>

              {carregandoProdutos ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  <Loader2 className="h-5 w-5 animate-spin" /> Carregando produtos…
                </div>
              ) : produtosFiltrados.length === 0 ? (
                <div className="py-16 text-center text-sm text-tinta-suave escuro:text-[#b6adc8]">Nenhum produto neste filtro. 🎉</div>
              ) : (
                <ul className="divide-y divide-linha escuro:divide-[#372f47]">
                  {produtosFiltrados.map((prod) => {
                    const foto = [prod.imagemUrl, ...(prod.imagens || [])].find(imagemValida)
                    const estoque = estoqueDe(prod)
                    const temPromo = Boolean(prod.precoPromocional && prod.precoPromocional > 0 && prod.precoPromocional < prod.preco)
                    const local = OPCOES_LOCAIS.find((loc) => loc.value === (prod.localCard || "CATALOGO_APENAS"))?.label
                    return (
                      <li key={prod.id} className="flex items-center gap-3 px-3 py-3 transition hover:bg-[#fdf6fa] escuro:hover:bg-[#231a2b] md:gap-4 md:px-4">
                        <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-[#f3eef8] escuro:bg-[#2a2438]">
                          {foto ? (
                            <img src={foto} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-tinta-suave/60 escuro:text-[#b6adc8]/60" title="Sem foto">
                              <ImageOff className="h-5 w-5" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handleAbrirEditarProduto(prod)}
                            className="block max-w-full truncate text-left text-sm font-semibold hover:text-rosa-forte escuro:hover:text-[#ff7fae]"
                          >
                            {formatarNomeProduto(prod.nome)}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="rounded-full bg-[#fdf0f6] escuro:bg-[#3a1d2c] px-2 py-0.5 font-semibold text-rosa-forte escuro:text-[#ff7fae]">{obterLabelCategoria(prod)}</span>
                            {prod.genero && (
                              <span className="rounded-full bg-[#f3eef8] escuro:bg-[#2a2438] px-2 py-0.5 font-semibold capitalize text-tinta-suave escuro:text-[#b6adc8]">{prod.genero}</span>
                            )}
                            {prod.faixaEtaria && !/n[aã]o definida/i.test(formatarFaixasEtarias(prod.faixaEtaria)) && (
                              <span className="hidden rounded-full bg-[#dff3fd] escuro:bg-[#142a3b] px-2 py-0.5 font-semibold text-ceu-forte escuro:text-[#86d0f7] sm:inline">{formatarFaixasEtarias(prod.faixaEtaria)}</span>
                            )}
                            {local && local !== "Apenas Catálogo" && (
                              <span className="hidden items-center gap-1 rounded-full bg-[#ede5f8] escuro:bg-[#2c2342] px-2 py-0.5 font-semibold text-lilas-forte escuro:text-[#c9b0ff] md:inline-flex">
                                <MapPin className="h-3 w-3" /> {local}
                              </span>
                            )}
                          </div>
                          {prod.tamanhos && prod.tamanhos.length > 0 && (
                            <div className="mt-1.5 hidden flex-wrap gap-1 md:flex">
                              {prod.tamanhos.map((t) => {
                                const qtd = Number(prod.estoquePorTamanho?.[t] ?? 0)
                                return (
                                  <span
                                    key={t}
                                    title={`Tamanho ${t}: ${qtd} un.`}
                                    className={`rounded-md border px-1.5 py-px text-[11px] font-bold ${
                                      qtd <= 0 ? "border-rose-200 escuro:border-rose-500/30 bg-rose-50 escuro:bg-rose-500/15 text-rose-700 escuro:text-rose-300 line-through" : "border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] text-tinta escuro:text-[#f1ecf8]"
                                    }`}
                                  >
                                    {t}<span className="font-normal text-tinta-suave escuro:text-[#b6adc8]">:</span> <span className={qtd <= 0 ? "" : "text-emerald-700 escuro:text-emerald-300"}>{qtd}</span>
                                  </span>
                                )
                              })}
                              {prod.cores && prod.cores.length > 0 && (
                                <span className="px-1 text-[10px] text-tinta-suave escuro:text-[#b6adc8]">· {prod.cores.length} cor(es)</span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="hidden w-28 text-right sm:block">
                          <span className={`block text-sm font-extrabold ${temPromo ? "text-rosa-forte escuro:text-[#ff7fae]" : ""}`}>
                            {formatarMoeda(temPromo ? Number(prod.precoPromocional) : prod.preco)}
                          </span>
                          {temPromo && <span className="text-[11px] text-tinta-suave escuro:text-[#b6adc8] line-through">{formatarMoeda(prod.preco)}</span>}
                        </div>

                        <span
                          className={`w-20 shrink-0 rounded-full px-2.5 py-1 text-center text-xs font-bold ${
                            estoque <= 0 ? "bg-rose-50 escuro:bg-rose-500/15 text-rose-700 escuro:text-rose-300" : estoque <= 3 ? "bg-amber-50 escuro:bg-amber-500/15 text-amber-800 escuro:text-amber-300" : "bg-emerald-50 escuro:bg-emerald-500/15 text-emerald-800 escuro:text-emerald-300"
                          }`}
                        >
                          {estoque <= 0 ? "Esgotado" : `${estoque} un.`}
                        </span>

                        <div className="flex shrink-0 items-center">
                          <a
                            href={`/produtos/${prod.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden rounded-full p-2 text-tinta-suave escuro:text-[#b6adc8] hover:bg-[#f3eef8] escuro:hover:bg-[#2a2438] hover:text-tinta escuro:hover:text-[#f1ecf8] md:block"
                            title="Ver na loja"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleAbrirEditarProduto(prod)}
                            className="rounded-full p-2 text-tinta-suave escuro:text-[#b6adc8] hover:bg-[#f3eef8] escuro:hover:bg-[#2a2438] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                            title="Editar produto"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProdutoParaExcluir(prod)}
                            className="rounded-full p-2 text-tinta-suave escuro:text-[#b6adc8] hover:bg-rose-50 escuro:hover:bg-rose-500/15 hover:text-rose-700 escuro:hover:text-rose-300"
                            title="Excluir produto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <p className="text-center text-xs text-tinta-suave escuro:text-[#b6adc8]">
              Mostrando {produtosFiltrados.length} de {produtos.length} produtos
            </p>
          </div>
        )}

        {/* ===================== PEDIDOS ===================== */}
        {abaAtiva === "pedidos" && (
          <div className="mx-auto max-w-6xl space-y-5">
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">Pedidos</h1>
              <p className="mt-1 text-sm text-tinta-suave escuro:text-[#b6adc8]">
                Ao mudar o status, o estoque é baixado ou devolvido automaticamente no site e no Tiny.
              </p>
            </div>

            <div className="sem-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              {["TODOS", "PAGO", "PENDENTE", "ENVIADO", "ENTREGUE", "CANCELADO"].map((st) => {
                const ativo = filtroStatusPedido === st
                const rotulo = st === "TODOS" ? "Todos" : st === "PAGO" ? "Para enviar" : STATUS_PEDIDO[st].rotulo.split(" ·")[0]
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFiltroStatusPedido(st)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      ativo ? "border-tinta escuro:border-[#f1ecf8] bg-tinta escuro:bg-rosa-forte text-white" : "border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] text-tinta escuro:text-[#f1ecf8] hover:border-rosa"
                    }`}
                  >
                    {rotulo}
                    <span className={`ml-1.5 text-xs ${ativo ? "text-white/70" : "text-tinta-suave escuro:text-[#b6adc8]"}`}>{contagemStatus[st] || 0}</span>
                  </button>
                )
              })}
            </div>

            <div className={`${cartao} overflow-hidden`}>
              <div className="border-b border-linha escuro:border-[#372f47] p-3 md:p-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave escuro:text-[#b6adc8]" />
                  <input
                    type="text"
                    value={buscaPedido}
                    onChange={(e) => setBuscaPedido(e.target.value)}
                    placeholder="Buscar por número do pedido, nome ou e-mail do cliente…"
                    className="h-11 w-full rounded-full border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] pl-11 pr-4 text-sm placeholder:text-tinta-suave/70 escuro:placeholder:text-[#b6adc8]/70 focus:border-rosa focus:bg-white escuro:focus:bg-[#1c1828] focus:outline-none"
                  />
                </div>
              </div>

              {carregandoPedidos ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  <Loader2 className="h-5 w-5 animate-spin" /> Carregando pedidos…
                </div>
              ) : pedidosFiltrados.length === 0 ? (
                <div className="py-16 text-center text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  {pedidos.length === 0 ? "Nenhum pedido ainda. Assim que alguém comprar, ele aparece aqui." : "Nenhum pedido neste filtro."}
                </div>
              ) : (
                <ul className="divide-y divide-linha escuro:divide-[#372f47]">
                  {pedidosFiltrados.map((ped) => {
                    const st = STATUS_PEDIDO[ped.status]
                    const qtdItens = (ped.itens || []).reduce((a, i) => a + (Number(i.quantidade) || 0), 0)
                    const erroTiny = (ped.itens || []).some((i) => i.tinyEstoqueErro)
                    const wpp = linkWhatsApp(
                      ped.cliente?.telefone,
                      `Olá, ${String(ped.cliente?.nome || "").split(" ")[0]}! Aqui é da JK Fashion Kids, sobre o seu pedido #${ped.id.slice(-8)}.`
                    )
                    return (
                      <li key={ped.id} className="flex flex-col gap-3 px-4 py-4 transition hover:bg-[#fdf6fa] escuro:hover:bg-[#231a2b] md:flex-row md:items-center">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{ped.cliente?.nome || "Cliente removido"}</span>
                            <span className="font-mono text-[11px] text-tinta-suave escuro:text-[#b6adc8]">#{ped.id.slice(-8)}</span>
                            {erroTiny && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 escuro:bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 escuro:text-amber-300" title="Alguma baixa de estoque não foi lançada no Tiny">
                                <AlertTriangle className="h-3 w-3" /> Conferir estoque no Tiny
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-tinta-suave escuro:text-[#b6adc8]">
                            {new Date(ped.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                            {" · "}
                            {qtdItens} {qtdItens === 1 ? "peça" : "peças"}
                            {" · "}
                            <span className="font-bold text-tinta escuro:text-[#f1ecf8]">{formatarMoeda(ped.total)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex items-center">
                            {atualizandoStatus === ped.id && <Loader2 className="absolute -left-5 h-4 w-4 animate-spin text-rosa-forte escuro:text-[#ff7fae]" />}
                            <select
                              value={ped.status}
                              onChange={(e) => handleMudarStatusPedido(ped.id, e.target.value)}
                              disabled={atualizandoStatus === ped.id}
                              aria-label="Status do pedido"
                              className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-bold focus:outline-none ${st?.classe || "border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828]"}`}
                            >
                              <option value="PENDENTE">Aguardando pagamento</option>
                              <option value="PAGO">Pago</option>
                              <option value="ENVIADO">Enviado</option>
                              <option value="ENTREGUE">Entregue</option>
                              <option value="CANCELADO">Cancelado</option>
                            </select>
                          </div>
                          {wpp && (
                            <a
                              href={wpp}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full border border-linha escuro:border-[#372f47] p-2 text-[#128c4a] escuro:text-[#5ee39a] hover:border-[#25d366] hover:bg-[#e8f8ee] escuro:hover:bg-[#12301f]"
                              title="Conversar com o cliente no WhatsApp"
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                                <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zm0 2a7 7 0 0 1 5.9 10.8l-.3.5.6 2.1-2.2-.6-.5.3A7 7 0 1 1 12 5z" />
                              </svg>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setPedidoDetalhes(ped)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-linha escuro:border-[#372f47] px-3 py-2 text-xs font-bold hover:border-rosa hover:text-rosa-forte escuro:hover:text-[#ff7fae]"
                          >
                            <Eye className="h-4 w-4" /> Detalhes
                          </button>
                          <button
                            type="button"
                            onClick={() => setPedidoParaExcluir(ped)}
                            className="rounded-full p-2 text-tinta-suave escuro:text-[#b6adc8] hover:bg-rose-50 escuro:hover:bg-rose-500/15 hover:text-rose-700 escuro:hover:text-rose-300"
                            title="Excluir venda (devolve o estoque se já tinha sido baixado)"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* ABA: CLIENTES */}
        {abaAtiva === "clientes" && (
          <div className="space-y-6 max-w-6xl">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-tinta escuro:text-[#f1ecf8]">Clientes Cadastrados</h1>
              <p className="text-xs text-tinta-suave escuro:text-[#b6adc8] mt-1">Listagem em tempo real de usuários no banco de dados.</p>
            </div>

            <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] rounded-2xl p-4 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-tinta-suave escuro:text-[#b6adc8]" />
                <input
                  type="text"
                  value={buscaCliente}
                  onChange={(e) => setBuscaCliente(e.target.value)}
                  placeholder="Buscar cliente por nome ou e-mail..."
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl py-2 pl-10 pr-4 text-xs text-tinta escuro:text-[#f1ecf8] placeholder-tinta-suave/70 focus:outline-none focus:border-rosa"
                />
              </div>

              {carregandoClientes ? (
                <div className="flex items-center justify-center py-12 text-tinta-suave escuro:text-[#b6adc8] gap-2 text-xs">
                  <Loader2 className="h-4 w-4 animate-spin" /> Carregando clientes...
                </div>
              ) : clientesFiltrados.length === 0 ? (
                <div className="text-center py-12 text-tinta-suave escuro:text-[#b6adc8] text-xs font-medium">
                  Nenhum cliente cadastrado no momento.
                </div>
              ) : (
                <div className="overflow-x-auto -mx-4 md:mx-0 px-4 md:px-0">
                  <table className="w-full text-left text-xs text-tinta escuro:text-[#f1ecf8] min-w-[500px]">
                    <thead className="bg-[#faf7fc] escuro:bg-[#120f1a] text-tinta-suave escuro:text-[#b6adc8] border-b border-linha escuro:border-[#372f47] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3">Nome</th>
                        <th className="p-3">E-mail</th>
                        <th className="p-3">Data Cadastro</th>
                        <th className="p-3">Permissão</th>
                        <th className="p-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-linha escuro:divide-[#372f47]">
                      {clientesFiltrados.map((cli) => (
                        <tr key={cli.id} className="hover:bg-[#f3eef8] escuro:hover:bg-[#2a2438] transition-colors">
                          <td className="p-3 font-semibold text-tinta escuro:text-[#f1ecf8]">{cli.nome}</td>
                          <td className="p-3 text-tinta-suave escuro:text-[#b6adc8]">{cli.email}</td>
                          <td className="p-3 text-tinta-suave escuro:text-[#b6adc8]">
                            {new Date(cli.createdAt).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                                cli.role === "ADMIN"
                                  ? "bg-[#fdf0f6] escuro:bg-[#3a1d2c] text-rosa-forte escuro:text-[#ff7fae] border-rose-500/20"
                                  : "bg-emerald-500/10 text-emerald-700 escuro:text-emerald-300 border-emerald-500/20"
                              }`}
                            >
                              {cli.role}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setClienteParaExcluir(cli)
                              }}
                              className="p-2 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded-lg transition-colors"
                              title="Excluir Conta"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA: MINHA CONTA */}
        {abaAtiva === "conta" && (
          <div className="mx-auto max-w-2xl space-y-5">
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">Minha conta</h1>
              <p className="mt-1 text-sm text-tinta-suave escuro:text-[#b6adc8]">Seus dados de acesso ao painel.</p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setSalvandoConta(true)
                try {
                  const res = await fetch("/api/admin/conta", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ nome: nomeAdmin, email: emailAdmin, senhaAtual, novaSenha }),
                  })
                  const data = await res.json().catch(() => ({}))
                  if (!res.ok) {
                    exibirToast(data.error || "Não foi possível salvar.", "error")
                    return
                  }
                  setSenhaAtual("")
                  setNovaSenha("")
                  exibirToast(data.senhaAlterada ? "Dados e senha atualizados!" : "Dados atualizados!")
                } finally {
                  setSalvandoConta(false)
                }
              }}
              className="space-y-4 rounded-3xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] p-5 md:p-6"
            >
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Nome</span>
                <input
                  type="text"
                  required
                  value={nomeAdmin}
                  onChange={(e) => setNomeAdmin(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] px-4 text-sm focus:border-rosa focus:bg-white escuro:focus:bg-[#1c1828] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">E-mail de acesso</span>
                <input
                  type="email"
                  required
                  value={emailAdmin}
                  onChange={(e) => setEmailAdmin(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] px-4 text-sm focus:border-rosa focus:bg-white escuro:focus:bg-[#1c1828] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">
                  Nova senha <span className="font-normal text-tinta-suave escuro:text-[#b6adc8]">(deixe em branco para manter)</span>
                </span>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="mínimo de 8 caracteres"
                  className="h-11 w-full rounded-2xl border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] px-4 text-sm focus:border-rosa focus:bg-white escuro:focus:bg-[#1c1828] focus:outline-none"
                />
              </label>
              <div className="rounded-2xl bg-[#fdf6fa] escuro:bg-[#231a2b] p-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">Senha atual (para confirmar)</span>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={senhaAtual}
                    onChange={(e) => setSenhaAtual(e.target.value)}
                    className="h-11 w-full rounded-2xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] px-4 text-sm focus:border-rosa focus:outline-none"
                  />
                </label>
              </div>
              <button type="submit" disabled={salvandoConta} className="btn-primario !py-3 !text-sm">
                {salvandoConta ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />}
                Salvar alterações
              </button>
            </form>
          </div>
        )}

        {/* ABA: CONFIGURAÇÕES */}
        {abaAtiva === "config" && (
          <div className="mx-auto max-w-3xl space-y-5">
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">Configurações</h1>
              <p className="mt-1 text-sm text-tinta-suave escuro:text-[#b6adc8]">Integrações da loja e listas usadas no cadastro de produtos.</p>
            </div>

            {/* Atualização automática do estoque */}
            <section className="space-y-4 rounded-3xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Atualização automática do estoque</h2>
                <SeloRotina />
              </div>
              <p className="text-sm text-tinta-suave escuro:text-[#b6adc8]">
                A cada 10 minutos o site confere o estoque de 15 produtos no Tiny (todo o catálogo em cerca de 1 hora),
                reenvia ao Tiny as baixas que falharam e cadastra produtos novos. Todo dia às 3h procura produtos novos no Tiny.
                O checkout sempre confere o estoque na hora da compra.
              </p>
              {!rotina?.agendamento?.ativo && rotina && (
                <p className="rounded-2xl border border-amber-200 escuro:border-amber-500/30 bg-amber-50 escuro:bg-amber-500/15 px-4 py-3 text-sm text-amber-900 escuro:text-amber-200">
                  {(rotina.agendamento as any).motivo}
                </p>
              )}
              {rotina?.status && (
                <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["Última rodada", haQuanto(rotina.status.em)],
                    ["Produtos atualizados na rodada", `${rotina.status.produtosAtualizados} de ${rotina.status.totalProdutos || "?"} no catálogo`],
                    ["Falharam na rodada", String(rotina.status.produtosFalharam)],
                    ["Voltaram ao estoque (Avise-me)", String(rotina.status.voltaramAoEstoque)],
                    ["Baixas reenviadas ao Tiny", String(rotina.status.movimentosReenviados)],
                    ["Produtos novos na fila", String(rotina.novosNaFila)],
                    ["Última busca de produtos novos", haQuanto(rotina.status.ultimaBuscaNovos)],
                  ].map(([rotulo, valor]) => (
                    <li key={rotulo} className="rounded-2xl bg-[#faf7fc] escuro:bg-[#120f1a] px-4 py-3">
                      <span className="block text-xs text-tinta-suave escuro:text-[#b6adc8]">{rotulo}</span>
                      <span className="font-bold">{valor}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Integrações */}
            <section className="space-y-4 rounded-3xl border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] p-5 md:p-6">
              <h2 className="text-lg font-bold">Integrações</h2>
              {!resumo ? (
                <div className="flex items-center gap-2 text-sm text-tinta-suave escuro:text-[#b6adc8]">
                  <Loader2 className="h-4 w-4 animate-spin" /> Verificando…
                </div>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[
                    { ok: resumo.integracoes?.tinyEstoqueAoVivo, nome: "Tiny · estoque ao vivo", dica: "Conectar pelo botão abaixo" },
                    { ok: resumo.integracoes?.tinyBaixaDeEstoque, nome: "Tiny · baixa de estoque nas vendas", dica: "TINY_API_TOKEN no .env" },
                    { ok: resumo.integracoes?.infinitePay, nome: "InfinitePay · pagamentos", dica: "INFINITEPAY_HANDLE no .env" },
                    { ok: resumo.integracoes?.emails, nome: "E-mails automáticos (Resend)", dica: "RESEND_API_KEY no .env" },
                  ].map((i) => (
                    <li key={i.nome} className={`flex items-start gap-3 rounded-2xl border p-3.5 ${i.ok ? "border-emerald-200 escuro:border-emerald-500/30 bg-emerald-50 escuro:bg-emerald-500/15" : "border-amber-200 escuro:border-amber-500/30 bg-amber-50 escuro:bg-amber-500/15"}`}>
                      {i.ok ? <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 escuro:text-emerald-300" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 escuro:text-amber-300" />}
                      <span className="text-sm">
                        <span className="block font-semibold">{i.nome}</span>
                        <span className={i.ok ? "text-emerald-800 escuro:text-emerald-300" : "text-amber-800 escuro:text-amber-300"}>{i.ok ? "Funcionando" : `Falta configurar · ${i.dica}`}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { window.location.href = "/api/tiny/oauth" }} className={botaoContorno}>
                  <Key className="h-4 w-4" /> Conectar / reconectar o Tiny
                </button>
              </div>

              <div className="space-y-2 border-t border-linha escuro:border-[#372f47] pt-4">
                <h3 className="text-sm font-bold">Endereços de aviso (webhooks)</h3>
                <p className="text-xs text-tinta-suave escuro:text-[#b6adc8]">Cadastre no painel de cada serviço para o site ser avisado automaticamente.</p>
                {[
                  { nome: "Tiny · estoque", url: `${resumo?.siteUrl || ""}/api/webhooks/tiny/estoque` },
                  { nome: "InfinitePay (já enviado em cada venda)", url: `${resumo?.siteUrl || ""}/api/webhooks/infinitepay` },
                ].map((w) => (
                  <div key={w.nome} className="flex flex-col gap-1.5 rounded-2xl bg-[#faf7fc] escuro:bg-[#120f1a] p-3 sm:flex-row sm:items-center">
                    <span className="w-56 shrink-0 text-xs font-semibold">{w.nome}</span>
                    <code className="flex-1 truncate text-xs text-tinta-suave escuro:text-[#b6adc8]">{w.url}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(w.url)
                        exibirToast("Endereço copiado!")
                      }}
                      className="rounded-full border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] px-3 py-1.5 text-xs font-bold hover:border-rosa hover:text-rosa-forte escuro:hover:text-[#ff7fae]"
                    >
                      Copiar
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* SEÇÃO: GERENCIAMENTO DE CATEGORIAS */}
            <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] p-4 md:p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" />
                  <h2 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8]">Categorias de Produtos</h2>
                </div>
                <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">{categorias.length} cadastradas</span>
              </div>

              <form onSubmit={handleAdicionarCategoria} className="flex gap-2">
                <input
                  type="text"
                  value={novaCategoriaLabel}
                  onChange={(e) => setNovaCategoriaLabel(e.target.value)}
                  placeholder="Nome da nova categoria (ex: Pijamas)..."
                  className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 bg-rosa-forte hover:bg-[#b0164f] text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors shrink-0"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              </form>

              <div className="space-y-2 pt-2">
                {categorias.map((cat) => (
                  <div
                    key={cat.value}
                    className="flex items-center justify-between bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{cat.label}</span>
                      <span className="text-[10px] font-mono text-tinta-suave escuro:text-[#b6adc8] bg-white escuro:bg-[#1c1828] px-2 py-0.5 rounded border border-linha escuro:border-[#372f47]">
                        {cat.value}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeletarCategoria(cat.value)
                      }}
                      className="p-1 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded-lg transition-colors"
                      title="Excluir Categoria"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* SEÇÃO: GERENCIAMENTO DE TAMANHOS */}
            <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] p-4 md:p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" />
                  <h2 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8]">Tamanhos de Produtos</h2>
                </div>
                <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">{opcoesTamanhos.length} cadastrados</span>
              </div>

              <form onSubmit={handleAdicionarTamanho} className="flex gap-2">
                <input
                  type="text"
                  value={novoTamanho}
                  onChange={(e) => setNovoTamanho(e.target.value)}
                  placeholder="Nome do novo tamanho (ex: 18, Extra G)..."
                  className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 bg-rosa-forte hover:bg-[#b0164f] text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors shrink-0"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              </form>

              <div className="flex flex-wrap gap-2 pt-2">
                {opcoesTamanhos.map((tam) => (
                  <div
                    key={tam.id}
                    className="flex items-center gap-2 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{tam.nome}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeletarTamanho(tam)
                      }}
                      className="p-1 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded-lg transition-colors"
                      title="Excluir Tamanho"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* SEÇÃO: GERENCIAMENTO DE CORES */}
            <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] p-4 md:p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" />
                  <h2 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8]">Cores de Produtos</h2>
                </div>
                <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">{opcoesCores.length} cadastradas</span>
              </div>

              <form onSubmit={handleAdicionarCor} className="flex gap-2">
                <input
                  type="text"
                  value={novaCor}
                  onChange={(e) => setNovaCor(e.target.value)}
                  placeholder="Nome da nova cor (ex: Rosa Bebê, Azul Marinho)..."
                  className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 bg-rosa-forte hover:bg-[#b0164f] text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors shrink-0"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              </form>

              <div className="flex flex-wrap gap-2 pt-2">
                {opcoesCores.map((cor) => (
                  <div
                    key={cor.id}
                    className="flex items-center gap-2 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{cor.nome}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeletarCor(cor)
                      }}
                      className="p-1 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded-lg transition-colors"
                      title="Excluir Cor"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* MODAL ITENS DO PEDIDO */}
      {pedidoDetalhes && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-lg rounded-2xl p-4 md:p-6 space-y-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-4">
              <div>
                <h2 className="text-base font-bold text-tinta escuro:text-[#f1ecf8]">Detalhes do Pedido</h2>
                <p className="text-xs text-rosa-forte escuro:text-[#ff7fae] font-mono font-semibold">#{pedidoDetalhes.id}</p>
              </div>
              <button type="button" onClick={() => setPedidoDetalhes(null)} className="text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <span className="text-xs font-semibold text-tinta-suave escuro:text-[#b6adc8] uppercase">Itens Comprados</span>
              <div className="divide-y divide-linha escuro:divide-[#372f47] max-h-60 overflow-y-auto pr-1">
                {pedidoDetalhes.itens.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.produto?.imagemUrl || ""}
                        alt={item.produto?.nome || "Produto"}
                        className="h-10 w-10 object-cover rounded-lg bg-[#f3eef8] escuro:bg-[#2a2438] border border-linha escuro:border-[#372f47] shrink-0"
                      />
                      <div>
                        <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">{item.produto?.nome || "Produto Não Encontrado"}</span>
                        <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">
                          {item.quantidade}x {formatarMoeda(item.precoUnitario)}
                          {item.tamanho && ` (Tamanho: ${item.tamanho})`}
                          {item.cor && ` (Cor: ${item.cor})`}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-rosa-forte escuro:text-[#ff7fae] shrink-0">
                      {formatarMoeda((item.quantidade || 0) * (item.precoUnitario || 0))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-linha escuro:border-[#372f47] pt-4 flex items-center justify-between">
              <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8]">Total Pago:</span>
              <span className="text-base font-bold text-emerald-700 escuro:text-emerald-300">
                {formatarMoeda(pedidoDetalhes.total)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CADASTRAR OU EDITAR PRODUTO */}
      {modalProduto && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-lg rounded-2xl p-4 md:p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-tinta escuro:text-[#f1ecf8]">
                {produtoEditando ? "Editar Produto e Estoque" : "Novo Produto"}
              </h2>
              <button type="button" onClick={() => setModalProduto(false)} className="text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarProduto} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Nome do Produto</label>
                <input
                  type="text"
                  required
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  placeholder="Ex: Conjunto Infantil Verão"
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Descrição</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Detalhes do tecido, estilo, lavagem..."
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Preço Normal (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formPreco}
                    onChange={(e) => setFormPreco(e.target.value)}
                    placeholder="89.90"
                    className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Preço Promocional (Opcional)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formPrecoPromocional}
                    onChange={(e) => setFormPrecoPromocional(e.target.value)}
                    placeholder="Ex: 69.90"
                    className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Estoque Total</label>
                {(formTamanhos.length > 0 || formCores.length > 0) ? (
                  <div className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-sm text-emerald-700 escuro:text-emerald-300 font-extrabold flex items-center justify-between">
                    <span>{totalEstoqueCalculado} unidades</span>
                    <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8] font-normal">(Somado das Variações)</span>
                  </div>
                ) : (
                  <input
                    type="number"
                    min="0"
                    value={formEstoqueManual}
                    onChange={(e) => setFormEstoqueManual(e.target.value)}
                    placeholder="Quantidade em estoque..."
                    className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-emerald-700 escuro:text-emerald-300 font-bold focus:outline-none focus:border-rosa"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Gênero</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormGenero("masculino")}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                      formGenero === "masculino"
                        ? "bg-rosa-forte text-white border-rosa shadow-lg shadow-rose-600/20"
                        : "bg-[#faf7fc] escuro:bg-[#120f1a] text-tinta-suave escuro:text-[#b6adc8] border-linha escuro:border-[#372f47] hover:border-linha escuro:hover:border-[#372f47] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                    }`}
                  >
                    Masculino
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormGenero("feminino")}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                      formGenero === "feminino"
                        ? "bg-rosa-forte text-white border-rosa shadow-lg shadow-rose-600/20"
                        : "bg-[#faf7fc] escuro:bg-[#120f1a] text-tinta-suave escuro:text-[#b6adc8] border-linha escuro:border-[#372f47] hover:border-linha escuro:hover:border-[#372f47] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                    }`}
                  >
                    Feminino
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormGenero("unissex")}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                      formGenero === "unissex"
                        ? "bg-rosa-forte text-white border-rosa shadow-lg shadow-rose-600/20"
                        : "bg-[#faf7fc] escuro:bg-[#120f1a] text-tinta-suave escuro:text-[#b6adc8] border-linha escuro:border-[#372f47] hover:border-linha escuro:hover:border-[#372f47] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                    }`}
                  >
                    Unissex
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-tinta escuro:text-[#f1ecf8] flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" /> Categoria do Produto
                  </label>
                  <button
                    type="button"
                    onClick={() => setModalGerenciarCategorias(true)}
                    className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] hover:text-rosa-forte escuro:hover:text-[#ff7fae] flex items-center gap-1 hover:underline"
                  >
                    <FolderPlus className="h-3 w-3" /> Gerenciar Categorias
                  </button>
                </div>
                <select
                  value={formCategoria}
                  onChange={(e) => setFormCategoria(e.target.value)}
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa cursor-pointer font-medium"
                >
                  {categorias.map((opcao) => (
                    <option key={opcao.value} value={opcao.value}>
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-tinta escuro:text-[#f1ecf8] flex items-center gap-1.5">
                    <Baby className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" /> Faixa Etária
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const todasSelecionadas =
                        formFaixaEtaria.length === TODAS_FAIXAS_ETARIAS.length

                      setFormFaixaEtaria(
                        todasSelecionadas
                          ? []
                          : [...TODAS_FAIXAS_ETARIAS]
                      )
                    }}
                    className="text-[10px] font-bold text-rosa-forte escuro:text-[#ff7fae] hover:text-rosa-forte escuro:hover:text-[#ff7fae] transition-colors"
                  >
                    {formFaixaEtaria.length === TODAS_FAIXAS_ETARIAS.length
                      ? "Desmarcar todas"
                      : "Selecionar todas"}
                  </button>
                </div>

                <p className="text-[10px] text-tinta-suave escuro:text-[#b6adc8] mb-2">
                  Selecione uma ou mais faixas de idade para este produto.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] p-3">
                  {OPCOES_FAIXA_ETARIA.map((opcao) => {
                    const selecionada =
                      formFaixaEtaria.includes(opcao.value)

                    return (
                      <label
                        key={opcao.value}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                          selecionada
                            ? "border-rose-500/50 bg-[#fdf0f6] escuro:bg-[#3a1d2c] text-tinta escuro:text-[#f1ecf8]"
                            : "border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828] text-tinta escuro:text-[#f1ecf8] hover:border-linha escuro:hover:border-[#372f47]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selecionada}
                          onChange={() => {
                            setFormFaixaEtaria((atual) =>
                              atual.includes(opcao.value)
                                ? atual.filter(
                                    (valor) => valor !== opcao.value
                                  )
                                : [...atual, opcao.value]
                            )
                          }}
                          className="h-4 w-4 accent-rose-600"
                        />

                        <span className="text-xs font-semibold">
                          {opcao.label}
                        </span>
                      </label>
                    )
                  })}
                </div>

                <div className="mt-2 min-h-[22px]">
                  {formFaixaEtaria.length === 0 ? (
                    <span className="text-[10px] text-amber-700 escuro:text-amber-300">
                      Nenhuma faixa selecionada.
                    </span>
                  ) : (
                    <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">
                      Selecionadas:{" "}
                      <span className="text-tinta escuro:text-[#f1ecf8] font-semibold">
                        {formatarFaixasEtarias(
                          formFaixaEtaria.join(",")
                        )}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" /> Estação do Produto
                </label>
                <select
                  value={formEstacao}
                  onChange={(e) =>
                    setFormEstacao(
                      e.target.value as "" | "inverno" | "verao"
                    )
                  }
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa cursor-pointer font-medium"
                >
                  <option value="">Não definida</option>
                  <option value="inverno">Inverno</option>
                  <option value="verao">Verão</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" /> Localização do Card na Loja
                </label>
                <select
                  value={formLocalCard}
                  onChange={(e) => setFormLocalCard(e.target.value)}
                  className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa cursor-pointer font-medium"
                >
                  {OPCOES_LOCAIS.map((opcao) => (
                    <option key={opcao.value} value={opcao.value}>
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-medium text-tinta escuro:text-[#f1ecf8] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" /> Imagens do Produto ({formImagens.length})
                  </span>
                  <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">A 1ª imagem será a capa principal</span>
                </label>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <input
                  type="file"
                  ref={cameraInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {formImagens.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-[#faf7fc] escuro:bg-[#120f1a] p-3 rounded-xl border border-linha escuro:border-[#372f47]">
                    {formImagens.map((img, index) => (
                      <div key={index} className="relative group h-20 rounded-lg overflow-hidden border border-linha escuro:border-[#372f47] bg-white escuro:bg-[#1c1828]">
                        <img src={img} alt={`Foto ${index + 1}`} className="w-full h-full object-cover" />
                        {index === 0 ? (
                          <span className="absolute bottom-1 left-1 bg-rosa-forte text-white text-[9px] px-1.5 py-0.5 rounded font-bold shadow flex items-center gap-1">
                            <Star className="h-2.5 w-2.5 fill-white" /> Capa
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDefinirCapaImagem(index)}
                            className="absolute bottom-1 left-1 bg-white escuro:bg-[#1c1828] hover:bg-rosa-forte text-white text-[9px] px-1.5 py-0.5 rounded font-semibold transition-colors"
                            title="Definir como capa principal"
                          >
                            Tornar Capa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemoverImagem(index)
                          }}
                          className="absolute top-1 right-1 bg-rosa-forte/90 hover:bg-[#b0164f] text-white p-1 rounded-full opacity-90 transition-opacity"
                          title="Remover imagem"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] p-3 text-center hover:border-rosa hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] transition-all group"
                  >
                    <div className="rounded-full bg-[#fdf0f6] escuro:bg-[#3a1d2c] p-2 text-rosa-forte escuro:text-[#ff7fae] group-hover:scale-110 transition-transform">
                      <Camera className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">Tirar Foto</span>
                      <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">Câmera do celular</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] p-3 text-center hover:border-rosa hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] transition-all group"
                  >
                    <div className="rounded-full bg-[#fdf0f6] escuro:bg-[#3a1d2c] p-2 text-rosa-forte escuro:text-[#ff7fae] group-hover:scale-110 transition-transform">
                      <Upload className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">Enviar Arquivo</span>
                      <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">Galeria / PC</span>
                    </div>
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={novaUrlImagem}
                    onChange={(e) => setNovaUrlImagem(e.target.value)}
                    placeholder="Ou cole a URL de uma imagem..."
                    className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2 text-[11px] text-tinta escuro:text-[#f1ecf8] placeholder-tinta-suave/70 focus:outline-none focus:border-rosa"
                  />
                  <button
                    type="button"
                    onClick={handleAdicionarUrlImagem}
                    className="bg-[#f3eef8] escuro:bg-[#2a2438] hover:bg-[#e2d8ef] escuro:hover:bg-[#3a3249] text-tinta escuro:text-[#f1ecf8] px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0"
                  >
                    Adicionar URL
                  </button>
                </div>
              </div>

              {/* CONTROLE DE TAMANHOS DO PRODUTO */}
              <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" />
                    Tamanhos Selecionados ({formTamanhos.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setModalGerenciarTamanhos(true)}
                    className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] hover:text-rosa-forte escuro:hover:text-[#ff7fae] flex items-center gap-1 hover:underline"
                  >
                    <FolderPlus className="h-3 w-3" /> Gerenciar Banco
                  </button>
                </div>

                {formTamanhos.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pb-1 border-b border-linha escuro:border-[#372f47]">
                    {formTamanhos.map((tam) => (
                      <span
                        key={tam}
                        className="inline-flex items-center gap-1.5 bg-rosa-forte/20 text-rosa-forte escuro:text-[#ff7fae] border border-rose-500/40 px-2.5 py-1 rounded-lg text-xs font-bold"
                      >
                        {tam}
                        <button
                          type="button"
                          onClick={() => handleRemoverTamanhoDoProduto(tam)}
                          className="hover:text-white hover:bg-rosa-forte rounded p-0.5 transition-colors"
                          title={`Remover tamanho ${tam} do produto`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-tinta-suave escuro:text-[#b6adc8] italic">
                    Nenhum tamanho selecionado para este produto.
                  </p>
                )}

                <div>
                  <span className="text-[11px] font-semibold text-tinta-suave escuro:text-[#b6adc8] block mb-1.5">
                    Puxar tamanhos do banco de dados:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                    {opcoesTamanhos.map((tam) => {
                      const selecionado = formTamanhos.includes(tam.nome)
                      return (
                        <button
                          key={tam.id}
                          type="button"
                          onClick={() => toggleTamanho(tam.nome)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                            selecionado
                              ? "bg-rosa-forte text-white border-rosa shadow-sm"
                              : "bg-white escuro:bg-[#1c1828] text-tinta-suave escuro:text-[#b6adc8] border-linha escuro:border-[#372f47] hover:border-linha escuro:hover:border-[#372f47] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                          }`}
                        >
                          {selecionado ? `✓ ${tam.nome}` : `+ ${tam.nome}`}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-linha escuro:border-[#372f47]">
                  <span className="text-[11px] font-semibold text-tinta-suave escuro:text-[#b6adc8] block mb-1">
                    Ou insira outro tamanho manualmente:
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tamanhoManualInput}
                      onChange={(e) => setTamanhoManualInput(e.target.value)}
                      placeholder="Ex: 18, Extra G..."
                      className="flex-1 bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-1.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                    />
                    <button
                      type="button"
                      onClick={handleAdicionarTamanhoManualAoProduto}
                      className="bg-[#f3eef8] escuro:bg-[#2a2438] hover:bg-[#e2d8ef] escuro:hover:bg-[#3a3249] text-tinta escuro:text-[#f1ecf8] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              </div>

              {/* ESTOQUE POR TAMANHO */}
              {formTamanhos.length > 0 && formCores.length === 0 && (
                <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                  <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">
                    Definir Quantidade por Tamanho
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {formTamanhos.map((tam) => (
                      <div key={tam} className="bg-white escuro:bg-[#1c1828] p-2 rounded-lg border border-linha escuro:border-[#372f47]">
                        <label className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] block mb-1">
                          Tamanho: {tam}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={formEstoquePorTamanho[tam] ?? 0}
                          onChange={(e) => handleQtdTamanhoChange(tam, parseInt(e.target.value) || 0)}
                          className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-lg p-1.5 text-xs text-emerald-700 escuro:text-emerald-300 font-bold focus:outline-none focus:border-rosa text-center"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {formTamanhos.length > 0 && formCores.length > 0 && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-[10px] text-tinta-suave escuro:text-[#b6adc8]">
                  O estoque por tamanho deste produto é definido diretamente na <strong className="text-emerald-700 escuro:text-emerald-300">matriz Cor × Tamanho</strong> abaixo. Não é necessário informar novamente a quantidade por tamanho.
                </div>
              )}

              {/* CONTROLE DE CORES DO PRODUTO */}
              <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-rosa-forte escuro:text-[#ff7fae]" />
                    Cores Selecionadas ({formCores.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setModalGerenciarCores(true)}
                    className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] hover:text-rosa-forte escuro:hover:text-[#ff7fae] flex items-center gap-1 hover:underline"
                  >
                    <FolderPlus className="h-3 w-3" /> Gerenciar Banco
                  </button>
                </div>

                {formCores.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pb-1 border-b border-linha escuro:border-[#372f47]">
                    {formCores.map((cor) => (
                      <span
                        key={cor}
                        className="inline-flex items-center gap-1.5 bg-rosa-forte/20 text-rosa-forte escuro:text-[#ff7fae] border border-rose-500/40 px-2.5 py-1 rounded-lg text-xs font-bold"
                      >
                        {cor}
                        <button
                          type="button"
                          onClick={() => handleRemoverCorDoProduto(cor)}
                          className="hover:text-white hover:bg-rosa-forte rounded p-0.5 transition-colors"
                          title={`Remover cor ${cor} do produto`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-tinta-suave escuro:text-[#b6adc8] italic">
                    Nenhuma cor selecionada para este produto.
                  </p>
                )}

                <div>
                  <span className="text-[11px] font-semibold text-tinta-suave escuro:text-[#b6adc8] block mb-1.5">
                    Puxar cores do banco de dados:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                    {opcoesCores.map((cor) => {
                      const selecionada = formCores.includes(cor.nome)
                      return (
                        <button
                          key={cor.id}
                          type="button"
                          onClick={() => toggleCor(cor.nome)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                            selecionada
                              ? "bg-rosa-forte text-white border-rosa shadow-sm"
                              : "bg-white escuro:bg-[#1c1828] text-tinta-suave escuro:text-[#b6adc8] border-linha escuro:border-[#372f47] hover:border-linha escuro:hover:border-[#372f47] hover:text-tinta escuro:hover:text-[#f1ecf8]"
                          }`}
                        >
                          {selecionada ? `✓ ${cor.nome}` : `+ ${cor.nome}`}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-linha escuro:border-[#372f47]">
                  <span className="text-[11px] font-semibold text-tinta-suave escuro:text-[#b6adc8] block mb-1">
                    Ou insira outra cor manualmente:
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={corManualInput}
                      onChange={(e) => setCorManualInput(e.target.value)}
                      placeholder="Ex: Rosa Bebê, Azul Marinho..."
                      className="flex-1 bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-1.5 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
                    />
                    <button
                      type="button"
                      onClick={handleAdicionarCorManualAoProduto}
                      className="bg-[#f3eef8] escuro:bg-[#2a2438] hover:bg-[#e2d8ef] escuro:hover:bg-[#3a3249] text-tinta escuro:text-[#f1ecf8] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              </div>

              {/* FOTO POR COR */}
              {formCores.length > 0 && (
                <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                  <div>
                    <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">
                      Foto de cada Cor
                    </span>
                    <p className="text-[10px] text-tinta-suave escuro:text-[#b6adc8] mt-1">
                      Cadastre uma foto específica para cada cor. Quando o cliente selecionar a cor, essa imagem poderá ser mostrada no produto.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {formCores.map((cor) => {
                      const imagemCor = formImagensPorCor[cor] || ""
                      const inputId = `imagem-cor-${cor.replace(/[^a-zA-Z0-9-_]/g, "-")}`

                      return (
                        <div key={cor} className="bg-white escuro:bg-[#1c1828] rounded-xl border border-linha escuro:border-[#372f47] p-3">
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <div>
                              <span className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] block">
                                Cor: {cor}
                              </span>
                              <span className="text-[10px] text-tinta-suave escuro:text-[#b6adc8]">
                                {imagemCor ? "Foto cadastrada" : "Sem foto específica"}
                              </span>
                            </div>

                            {imagemCor && (
                              <button
                                type="button"
                                onClick={() => handleRemoverImagemCor(cor)}
                                className="text-[10px] font-bold text-rosa-forte escuro:text-[#ff7fae] hover:text-rosa-forte escuro:hover:text-[#ff7fae]"
                              >
                                Remover foto
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row gap-3">
                            <div className="h-28 w-28 rounded-xl overflow-hidden border border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] shrink-0 flex items-center justify-center">
                              {imagemCor ? (
                                <img
                                  src={imagemCor}
                                  alt={`Foto da cor ${cor}`}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="h-7 w-7 text-tinta-suave/50 escuro:text-[#b6adc8]/50" />
                              )}
                            </div>

                            <div className="flex-1 space-y-2">
                              <input
                                id={inputId}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => handleImagemCorFileChange(cor, e)}
                              />

                              <label
                                htmlFor={inputId}
                                className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-linha escuro:border-[#372f47] bg-[#faf7fc] escuro:bg-[#120f1a] p-3 text-center hover:border-rosa hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] transition-all cursor-pointer"
                              >
                                <Upload className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" />
                                <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8]">
                                  Escolher foto da cor
                                </span>
                              </label>

                              <input
                                type="url"
                                value={imagemCor.startsWith("data:") ? "" : imagemCor}
                                onChange={(e) => handleImagemCorUrlChange(cor, e.target.value)}
                                placeholder="Ou cole a URL da foto..."
                                className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl p-2 text-[11px] text-tinta escuro:text-[#f1ecf8] placeholder-tinta-suave/70 focus:outline-none focus:border-rosa"
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ESTOQUE POR COR E TAMANHO */}
              {formCores.length > 0 && formTamanhos.length > 0 && (
                <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                  <div>
                    <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">
                      Estoque por Cor e Tamanho
                    </span>
                    <p className="text-[10px] text-tinta-suave escuro:text-[#b6adc8] mt-1">
                      Informe exatamente quantas unidades existem de cada cor em cada tamanho. O estoque total será calculado automaticamente pela soma da matriz.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-linha escuro:border-[#372f47]">
                    <table className="w-full min-w-max text-xs border-collapse">
                      <thead>
                        <tr className="bg-white escuro:bg-[#1c1828]">
                          <th className="sticky left-0 z-10 bg-white escuro:bg-[#1c1828] border-b border-r border-linha escuro:border-[#372f47] px-3 py-2.5 text-left text-[10px] uppercase tracking-wider text-tinta-suave escuro:text-[#b6adc8]">
                            Cor \ Tamanho
                          </th>
                          {formTamanhos.map((tam) => (
                            <th key={tam} className="border-b border-linha escuro:border-[#372f47] px-3 py-2.5 text-center text-[10px] uppercase tracking-wider text-tinta-suave escuro:text-[#b6adc8]">
                              {tam}
                            </th>
                          ))}
                          <th className="border-b border-l border-linha escuro:border-[#372f47] px-3 py-2.5 text-center text-[10px] uppercase tracking-wider text-rosa-forte escuro:text-[#ff7fae]">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-linha escuro:divide-[#372f47]">
                        {formCores.map((cor) => {
                          const totalCor = formTamanhos.reduce(
                            (total, tam) => total + obterEstoqueDaMatriz(cor, tam),
                            0
                          )

                          return (
                            <tr key={cor} className="bg-[#faf7fc] escuro:bg-[#120f1a]">
                              <td className="sticky left-0 z-10 bg-[#faf7fc] escuro:bg-[#120f1a] border-r border-linha escuro:border-[#372f47] px-3 py-2">
                                <span className="font-bold text-rosa-forte escuro:text-[#ff7fae] whitespace-nowrap">{cor}</span>
                              </td>

                              {formTamanhos.map((tam) => (
                                <td key={`${cor}-${tam}`} className="px-2 py-2 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    value={formEstoquePorCor[cor]?.[tam] ?? 0}
                                    onChange={(e) =>
                                      handleQtdCorTamanhoChange(
                                        cor,
                                        tam,
                                        Number.parseInt(e.target.value, 10) || 0
                                      )
                                    }
                                    className="w-16 bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] rounded-lg px-2 py-1.5 text-xs text-emerald-700 escuro:text-emerald-300 font-bold text-center focus:outline-none focus:border-rosa"
                                    aria-label={`Estoque da cor ${cor} no tamanho ${tam}`}
                                  />
                                </td>
                              ))}

                              <td className="border-l border-linha escuro:border-[#372f47] px-3 py-2 text-center font-black text-emerald-700 escuro:text-emerald-300">
                                {totalCor}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-white escuro:bg-[#1c1828]">
                          <td className="sticky left-0 z-10 bg-white escuro:bg-[#1c1828] border-r border-linha escuro:border-[#372f47] px-3 py-2.5 text-[10px] font-bold uppercase text-tinta-suave escuro:text-[#b6adc8]">
                            Total por tamanho
                          </td>
                          {formTamanhos.map((tam) => {
                            const totalTamanho = formCores.reduce(
                              (total, cor) => total + obterEstoqueDaMatriz(cor, tam),
                              0
                            )
                            return (
                              <td key={tam} className="px-3 py-2.5 text-center text-emerald-700 escuro:text-emerald-300 font-black">
                                {totalTamanho}
                              </td>
                            )
                          })}
                          <td className="border-l border-linha escuro:border-[#372f47] px-3 py-2.5 text-center text-tinta escuro:text-[#f1ecf8] font-black">
                            {totalEstoqueCalculado}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {/* ESTOQUE POR COR SEM TAMANHO */}
              {formCores.length > 0 && formTamanhos.length === 0 && (
                <div className="space-y-3 bg-[#faf7fc] escuro:bg-[#120f1a] p-3.5 rounded-xl border border-linha escuro:border-[#372f47]">
                  <div>
                    <span className="text-xs font-bold text-tinta escuro:text-[#f1ecf8] block">
                      Definir Quantidade por Cor
                    </span>
                    <p className="text-[10px] text-tinta-suave escuro:text-[#b6adc8] mt-1">
                      Como este produto não possui tamanhos, informe o estoque total de cada cor.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {formCores.map((cor) => (
                      <div key={cor} className="bg-white escuro:bg-[#1c1828] p-2 rounded-lg border border-linha escuro:border-[#372f47]">
                        <label className="text-[11px] font-bold text-rosa-forte escuro:text-[#ff7fae] block mb-1">
                          Cor: {cor}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={formEstoquePorCorLegado[cor] ?? 0}
                          onChange={(e) =>
                            handleQtdCorSemTamanhoChange(
                              cor,
                              Number.parseInt(e.target.value, 10) || 0
                            )
                          }
                          className="w-full bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-lg p-1.5 text-xs text-emerald-700 escuro:text-emerald-300 font-bold focus:outline-none focus:border-rosa text-center"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-linha escuro:border-[#372f47] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalProduto(false)}
                  className="px-4 py-2.5 rounded-xl border border-linha escuro:border-[#372f47] text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8] text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoProduto}
                  className="px-5 py-2.5 rounded-xl bg-rosa-forte hover:bg-[#b0164f] text-white text-xs font-bold transition-colors shadow-lg shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {salvandoProduto && <Loader2 className="h-4 w-4 animate-spin" />}
                  {produtoEditando ? "Salvar Alterações" : "Cadastrar Produto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL GERENCIAR CATEGORIAS */}
      {modalGerenciarCategorias && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[110]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-md rounded-2xl p-4 md:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
              <h3 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8] flex items-center gap-2">
                <Tag className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" /> Gerenciar Categorias da Loja
              </h3>
              <button type="button" onClick={() => setModalGerenciarCategorias(false)} className="text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdicionarCategoria} className="flex gap-2">
              <input
                type="text"
                value={novaCategoriaLabel}
                onChange={(e) => setNovaCategoriaLabel(e.target.value)}
                placeholder="Nome da categoria (ex: Pijamas)..."
                className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
              />
              <button
                type="submit"
                className="bg-rosa-forte hover:bg-[#b0164f] text-white px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0"
              >
                Adicionar
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {categorias.map((cat) => (
                <div key={cat.value} className="flex items-center justify-between bg-[#faf7fc] escuro:bg-[#120f1a] p-2.5 rounded-xl border border-linha escuro:border-[#372f47] text-xs">
                  <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{cat.label}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletarCategoria(cat.value)}
                    className="p-1 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded-lg transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL GERENCIAR TAMANHOS */}
      {modalGerenciarTamanhos && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[110]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-md rounded-2xl p-4 md:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
              <h3 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8] flex items-center gap-2">
                <Package className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" /> Gerenciar Banco de Tamanhos
              </h3>
              <button type="button" onClick={() => setModalGerenciarTamanhos(false)} className="text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdicionarTamanho} className="flex gap-2">
              <input
                type="text"
                value={novoTamanho}
                onChange={(e) => setNovoTamanho(e.target.value)}
                placeholder="Nome do tamanho (ex: 18)..."
                className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
              />
              <button
                type="submit"
                className="bg-rosa-forte hover:bg-[#b0164f] text-white px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0"
              >
                Adicionar
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto flex flex-wrap gap-2 pr-1">
              {opcoesTamanhos.map((tam) => (
                <div key={tam.id} className="flex items-center gap-2 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] px-3 py-1.5 rounded-xl text-xs">
                  <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{tam.nome}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletarTamanho(tam)}
                    className="p-0.5 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL GERENCIAR CORES */}
      {modalGerenciarCores && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[110]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-md rounded-2xl p-4 md:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-linha escuro:border-[#372f47] pb-3">
              <h3 className="text-sm font-bold text-tinta escuro:text-[#f1ecf8] flex items-center gap-2">
                <Palette className="h-4 w-4 text-rosa-forte escuro:text-[#ff7fae]" /> Gerenciar Banco de Cores
              </h3>
              <button type="button" onClick={() => setModalGerenciarCores(false)} className="text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdicionarCor} className="flex gap-2">
              <input
                type="text"
                value={novaCor}
                onChange={(e) => setNovaCor(e.target.value)}
                placeholder="Nome da cor (ex: Rosa Bebê)..."
                className="flex-1 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] rounded-xl px-3 py-2 text-xs text-tinta escuro:text-[#f1ecf8] focus:outline-none focus:border-rosa"
              />
              <button
                type="submit"
                className="bg-rosa-forte hover:bg-[#b0164f] text-white px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0"
              >
                Adicionar
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto flex flex-wrap gap-2 pr-1">
              {opcoesCores.map((cor) => (
                <div key={cor.id} className="flex items-center gap-2 bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] px-3 py-1.5 rounded-xl text-xs">
                  <span className="font-semibold text-tinta escuro:text-[#f1ecf8]">{cor.nome}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletarCor(cor)}
                    className="p-0.5 text-tinta-suave escuro:text-[#b6adc8] hover:text-rosa-forte escuro:hover:text-[#ff7fae] hover:bg-[#fdf0f6] escuro:hover:bg-[#3a1d2c] rounded transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAÇÃO EXCLUSÃO DE PRODUTO */}
      {produtoParaExcluir && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[120]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-sm rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="h-12 w-12 rounded-2xl bg-[#fdf0f6] escuro:bg-[#3a1d2c] border border-rose-500/20 text-rosa-forte escuro:text-[#ff7fae] flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-tinta escuro:text-[#f1ecf8]">Excluir Produto?</h3>
              <p className="text-xs text-tinta-suave escuro:text-[#b6adc8] mt-1">
                Você tem certeza que deseja excluir <span className="text-tinta escuro:text-[#f1ecf8] font-semibold">"{produtoParaExcluir.nome}"</span>? Esta ação é irreversible.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProdutoParaExcluir(null)}
                className="flex-1 py-2.5 rounded-xl border border-linha escuro:border-[#372f47] text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusao}
                disabled={deletandoProduto}
                className="flex-1 py-2.5 rounded-xl bg-rosa-forte hover:bg-[#b0164f] text-white text-xs font-bold transition-colors shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
              >
                {deletandoProduto && <Loader2 className="h-4 w-4 animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAÇÃO EXCLUSÃO DE CLIENTE */}
      {clienteParaExcluir && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[120]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-sm rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="h-12 w-12 rounded-2xl bg-[#fdf0f6] escuro:bg-[#3a1d2c] border border-rose-500/20 text-rosa-forte escuro:text-[#ff7fae] flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-tinta escuro:text-[#f1ecf8]">Excluir Conta do Cliente?</h3>
              <p className="text-xs text-tinta-suave escuro:text-[#b6adc8] mt-1">
                Tem certeza que deseja remover o usuário <span className="text-tinta escuro:text-[#f1ecf8] font-semibold">"{clienteParaExcluir.nome}"</span>?
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setClienteParaExcluir(null)}
                className="flex-1 py-2.5 rounded-xl border border-linha escuro:border-[#372f47] text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoCliente}
                disabled={deletandoCliente}
                className="flex-1 py-2.5 rounded-xl bg-rosa-forte hover:bg-[#b0164f] text-white text-xs font-bold transition-colors shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
              >
                {deletandoCliente && <Loader2 className="h-4 w-4 animate-spin" />}
                Excluir Conta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAÇÃO EXCLUSÃO DE PEDIDO */}
      {pedidoParaExcluir && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-[120]">
          <div className="bg-white escuro:bg-[#1c1828] border border-linha escuro:border-[#372f47] w-full max-w-sm rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="h-12 w-12 rounded-2xl bg-[#fdf0f6] escuro:bg-[#3a1d2c] border border-rose-500/20 text-rosa-forte escuro:text-[#ff7fae] flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-tinta escuro:text-[#f1ecf8]">Excluir Pedido e Devolver Itens?</h3>
              <p className="text-xs text-tinta-suave escuro:text-[#b6adc8] mt-1">
                Ao excluir este pedido, os itens serão automaticamente estornados para o estoque dos produtos.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPedidoParaExcluir(null)}
                className="flex-1 py-2.5 rounded-xl border border-linha escuro:border-[#372f47] text-tinta-suave escuro:text-[#b6adc8] hover:text-tinta escuro:hover:text-[#f1ecf8] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoPedido}
                disabled={deletandoPedido}
                className="flex-1 py-2.5 rounded-xl bg-rosa-forte hover:bg-[#b0164f] text-white text-xs font-bold transition-colors shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
              >
                {deletandoPedido && <Loader2 className="h-4 w-4 animate-spin" />}
                Excluir Venda
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
