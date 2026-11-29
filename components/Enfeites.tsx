"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"

// Enfeites desenhados com as cores da marca. São decorativos:
// ficam escondidos dos leitores de tela e não recebem clique.

type PropsEnfeite = { className?: string; style?: CSSProperties; cor?: string }

export function Nuvem({ className = "", style, cor = "#ffffff" }: PropsEnfeite) {
  return (
    <svg viewBox="0 0 120 70" className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <path
        d="M30 62h62a24 24 0 0 0 2-48 30 30 0 0 0-56-4A22 22 0 0 0 30 62z"
        fill={cor}
        stroke="#e9dff5"
        strokeWidth="3"
      />
    </svg>
  )
}

export function Estrela({ className = "", style, cor = "#ffd54f" }: PropsEnfeite) {
  return (
    <svg viewBox="0 0 24 24" className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <path
        d="M12 1.5l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 8.7l7.1-.6z"
        fill={cor}
        stroke="#2a2340"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Brilho({ className = "", style, cor = "#f48fb1" }: PropsEnfeite) {
  return (
    <svg viewBox="0 0 24 24" className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill={cor} />
    </svg>
  )
}

export function Balao({ className = "", style, cor = "#f48fb1" }: PropsEnfeite) {
  return (
    <svg viewBox="0 0 40 80" className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <path d="M20 48c-10 0-18-10-18-22S10 2 20 2s18 12 18 24-8 22-18 22z" fill={cor} stroke="#2a2340" strokeWidth="1.5" />
      <path d="M17 48l3 5 3-5z" fill={cor} stroke="#2a2340" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M20 53c-4 6 4 10 0 16s3 8 0 10" fill="none" stroke="#2a2340" strokeWidth="1.2" />
      <ellipse cx="13" cy="16" rx="3.5" ry="6" fill="#ffffff" opacity="0.55" transform="rotate(20 13 16)" />
    </svg>
  )
}

export function Coracao({ className = "", style, cor = "#f06292" }: PropsEnfeite) {
  return (
    <svg viewBox="0 0 24 22" className={`pointer-events-none select-none ${className}`} style={style} aria-hidden="true">
      <path
        d="M12 21s-9-5.6-9-12A5 5 0 0 1 12 6a5 5 0 0 1 9 3c0 6.4-9 12-9 12z"
        fill={cor}
        stroke="#2a2340"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Faz o conteúdo "surgir" (sobe e aparece) quando entra na tela.
// atraso em ms permite criar efeito cascata numa lista.
export function Revelar({
  children,
  atraso = 0,
  className = "",
}: {
  children: ReactNode
  atraso?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === "undefined") {
      setVisivel(true)
      return
    }
    const obs = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisivel(true)
          obs.disconnect()
        }
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.05 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`${visivel ? "animate-surgir" : "opacity-0"} ${className}`}
      style={visivel ? { animationDelay: `${atraso}ms` } : undefined}
    >
      {children}
    </div>
  )
}
