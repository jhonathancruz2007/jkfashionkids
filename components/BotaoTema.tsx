"use client"

import { Moon, Sun } from "lucide-react"
import type { MouseEvent } from "react"

// Botão redondo de tema: mostra a lua no tema claro (para escurecer)
// e o sol no tema escuro (para clarear). Os ícones giram ao trocar.
export default function BotaoTema({
  escuro,
  onAlternar,
  className = "",
}: {
  escuro: boolean
  onAlternar: (e: MouseEvent<HTMLButtonElement>) => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border transition-colors duration-300 active:scale-90 ${
        escuro
          ? "border-[#372f47] bg-[#2a2438] text-[#ffd54f] hover:border-[#ffd54f]/60"
          : "border-linha bg-[#faf7fc] text-lilas-forte hover:border-lilas"
      } ${className}`}
    >
      <Sun
        aria-hidden="true"
        className={`absolute h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          escuro ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"
        }`}
      />
      <Moon
        aria-hidden="true"
        className={`absolute h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          escuro ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
        }`}
      />
    </button>
  )
}
