// Sons da loja gerados pelo navegador (Web Audio): nenhum arquivo de áudio.
// Os navegadores só liberam som depois de algum clique/toque na página;
// por isso liberarSons() é chamado no primeiro clique. Se o som estiver
// bloqueado, nada acontece (não quebra a página).

let contexto: AudioContext | null = null

function obterContexto(): AudioContext | null {
  if (typeof window === "undefined") return null
  const Ctx = window.AudioContext || (window as any).webkitAudioContext
  if (!Ctx) return null
  if (!contexto) contexto = new Ctx()
  if (contexto.state === "suspended") contexto.resume().catch(() => undefined)
  return contexto
}

// Chame num clique/toque para destravar o áudio do navegador
export function liberarSons() {
  obterContexto()
}

// Prepara a liberação automática no primeiro clique/toque/tecla
export function liberarSonsNoPrimeiroToque() {
  if (typeof window === "undefined") return
  const liberar = () => {
    liberarSons()
    window.removeEventListener("pointerdown", liberar)
    window.removeEventListener("keydown", liberar)
  }
  window.addEventListener("pointerdown", liberar, { once: true })
  window.addEventListener("keydown", liberar, { once: true })
}

// Uma nota com ataque rápido e "rabo" suave, tipo sininho
function nota(ctx: AudioContext, freq: number, inicio: number, duracao: number, volume = 0.18, tipo: OscillatorType = "sine") {
  const osc = ctx.createOscillator()
  const ganho = ctx.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(freq, inicio)
  ganho.gain.setValueAtTime(0.0001, inicio)
  ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.012)
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao)
  osc.connect(ganho).connect(ctx.destination)
  osc.start(inicio)
  osc.stop(inicio + duracao + 0.05)
  // harmônico leve para soar como sininho
  const brilho = ctx.createOscillator()
  const ganhoBrilho = ctx.createGain()
  brilho.type = "sine"
  brilho.frequency.setValueAtTime(freq * 2.01, inicio)
  ganhoBrilho.gain.setValueAtTime(0.0001, inicio)
  ganhoBrilho.gain.exponentialRampToValueAtTime(volume * 0.25, inicio + 0.01)
  ganhoBrilho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao * 0.6)
  brilho.connect(ganhoBrilho).connect(ctx.destination)
  brilho.start(inicio)
  brilho.stop(inicio + duracao)
}

// "Plim" curto: produto foi para a sacola
export function tocarSomSacola() {
  const ctx = obterContexto()
  if (!ctx || ctx.state !== "running") return
  const t = ctx.currentTime
  nota(ctx, 987.77, t, 0.18, 0.12) // Si
  nota(ctx, 1318.51, t + 0.07, 0.35, 0.12) // Mi
}

// Comemoração: compra confirmada (3 notas subindo)
export function tocarSomCompra() {
  const ctx = obterContexto()
  if (!ctx || ctx.state !== "running") return
  const t = ctx.currentTime
  nota(ctx, 783.99, t, 0.3, 0.16) // Sol
  nota(ctx, 1046.5, t + 0.12, 0.3, 0.16) // Dó
  nota(ctx, 1318.51, t + 0.24, 0.6, 0.18) // Mi
  nota(ctx, 1567.98, t + 0.24, 0.6, 0.08) // Sol (acorde)
}

// Nova venda no painel: caixa registradora completa, feita para chamar
// atenção (~2,5 s): gaveta abrindo, sino forte, moedas e fanfarra.
export function tocarSomNovaVenda() {
  const ctx = obterContexto()
  if (!ctx || ctx.state !== "running") return
  const t0 = ctx.currentTime + 0.02

  // Saída com limitador: som alto sem distorcer
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -10
  limitador.knee.value = 6
  limitador.ratio.value = 12
  limitador.attack.value = 0.003
  limitador.release.value = 0.2
  const mestre = ctx.createGain()
  mestre.gain.value = 0.9
  mestre.connect(limitador).connect(ctx.destination)

  const tom = (freq: number, inicio: number, dur: number, vol: number, tipo: OscillatorType = "sine") => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(freq, inicio)
    g.gain.setValueAtTime(0.0001, inicio)
    g.gain.exponentialRampToValueAtTime(vol, inicio + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur)
    o.connect(g).connect(mestre)
    o.start(inicio)
    o.stop(inicio + dur + 0.05)
  }

  const ruido = (inicio: number, dur: number, vol: number, filtroTipo: BiquadFilterType, freq: number) => {
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buf = ctx.createBuffer(1, n, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filtro = ctx.createBiquadFilter()
    filtro.type = filtroTipo
    filtro.frequency.value = freq
    const g = ctx.createGain()
    g.gain.value = vol
    src.connect(filtro).connect(g).connect(mestre)
    src.start(inicio)
  }

  // 1) "Tchunk": gaveta da caixa abrindo
  const bumbo = ctx.createOscillator()
  const gBumbo = ctx.createGain()
  bumbo.type = "sine"
  bumbo.frequency.setValueAtTime(180, t0)
  bumbo.frequency.exponentialRampToValueAtTime(55, t0 + 0.12)
  gBumbo.gain.setValueAtTime(0.0001, t0)
  gBumbo.gain.exponentialRampToValueAtTime(0.9, t0 + 0.005)
  gBumbo.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18)
  bumbo.connect(gBumbo).connect(mestre)
  bumbo.start(t0)
  bumbo.stop(t0 + 0.2)
  ruido(t0, 0.09, 0.5, "bandpass", 1800)

  // 2) "DING!": sino metálico (parciais de sino real) com eco longo
  const sino = t0 + 0.1
  const fundamental = 1318.5 // Mi
  for (const [razao, vol, dur] of [[1, 0.55, 1.6], [2.76, 0.28, 1.1], [5.4, 0.16, 0.7], [8.93, 0.08, 0.45]]) {
    tom(fundamental * razao, sino, dur, vol)
  }
  // segundo toque do sino, como a campainha da caixa
  for (const [razao, vol, dur] of [[1, 0.4, 1.3], [2.76, 0.2, 0.9], [5.4, 0.1, 0.5]]) {
    tom(fundamental * 1.335 * razao, sino + 0.14, dur, vol) // Lá
  }

  // 3) Moedas chacoalhando
  for (let i = 0; i < 12; i++) {
    const quando = sino + 0.25 + i * 0.045 + Math.random() * 0.02
    tom(3200 + Math.random() * 2600, quando, 0.06 + Math.random() * 0.05, 0.12 + Math.random() * 0.08, "triangle")
  }

  // 4) Fanfarra: Dó-Mi-Sol-Dó subindo
  const f0 = sino + 0.85
  ;[523.25, 659.25, 783.99].forEach((freq, i) => {
    tom(freq, f0 + i * 0.11, 0.22, 0.32, "triangle")
    tom(freq * 2, f0 + i * 0.11, 0.18, 0.1)
  })
  tom(1046.5, f0 + 0.33, 0.9, 0.42, "triangle")
  tom(1318.5, f0 + 0.33, 0.9, 0.2)
  tom(1567.98, f0 + 0.33, 0.9, 0.16)
}

// Pisca o título da aba até alguém voltar para ela (para vendas que
// chegam com o painel em segundo plano)
let piscando: ReturnType<typeof setInterval> | null = null
export function piscarTituloAba(mensagem: string) {
  if (typeof document === "undefined") return
  if (piscando) clearInterval(piscando)
  const original = document.title.replace(/^💰 .*? · /, "")
  let alterna = false
  piscando = setInterval(() => {
    alterna = !alterna
    document.title = alterna ? `💰 ${mensagem} · ${original}` : original
  }, 900)
  const parar = () => {
    if (document.visibilityState !== "visible") return
    if (piscando) clearInterval(piscando)
    piscando = null
    document.title = original
    document.removeEventListener("visibilitychange", parar)
    window.removeEventListener("focus", parar)
  }
  // se a aba já está à vista, pisca por 6 segundos
  if (document.visibilityState === "visible") setTimeout(parar, 6000)
  document.addEventListener("visibilitychange", parar)
  window.addEventListener("focus", parar)
}

// Toca agora se o áudio já estiver liberado; senão, toca no primeiro
// toque/clique do cliente na página (ex.: quem volta da InfinitePay).
export function tocarQuandoPuder(tocar: () => void) {
  const ctx = obterContexto()
  if (ctx?.state === "running") {
    tocar()
    return
  }
  if (typeof window === "undefined") return
  const aoTocar = () => {
    liberarSons()
    // pequeno atraso para o contexto terminar de "acordar"
    setTimeout(tocar, 60)
  }
  window.addEventListener("pointerdown", aoTocar, { once: true })
}

// Estado do áudio do navegador: "running" = som liberado
export function audioLiberado(): boolean {
  return contexto?.state === "running"
}

// Avisa quando o áudio for liberado/bloqueado (para mostrar a faixa no painel)
export function aoMudarAudio(callback: (liberado: boolean) => void): () => void {
  if (typeof window === "undefined") return () => undefined
  let ativo = true
  const verificar = () => {
    if (ativo) callback(contexto?.state === "running")
  }
  const intervalo = setInterval(verificar, 1500)
  window.addEventListener("pointerdown", () => setTimeout(verificar, 150))
  verificar()
  return () => {
    ativo = false
    clearInterval(intervalo)
  }
}

// Notificação do sistema (Windows/celular), que toca o som de notificação
// do próprio sistema mesmo com o navegador minimizado
export function notificacoesPermitidas(): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "granted"
}

export async function pedirPermissaoNotificacao(): Promise<boolean> {
  if (typeof Notification === "undefined") return false
  if (Notification.permission === "granted") return true
  if (Notification.permission === "denied") return false
  return (await Notification.requestPermission()) === "granted"
}

export function notificarSistema(titulo: string, corpo: string) {
  if (!notificacoesPermitidas()) return
  try {
    const n = new Notification(titulo, {
      body: corpo,
      icon: "/icon.svg",
      tag: `venda-${Date.now()}`,
      requireInteraction: true, // fica na tela até alguém ver
    })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    // alguns navegadores só permitem notificação via service worker
  }
}
