"use client"

import { useEffect, useState } from "react"
import { ArrowUp } from "lucide-react"

export default function VoltarAoTopo() {
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const aoRolar = () => setVisivel(window.scrollY > 300)
    aoRolar()
    window.addEventListener("scroll", aoRolar, { passive: true })
    return () => window.removeEventListener("scroll", aoRolar)
  }, [])

  const subir = () => window.scrollTo({ top: 0, behavior: "smooth" })

  return (
    <button
      type="button"
      onClick={subir}
      aria-label="Voltar ao topo"
      className={`group fixed bottom-24 right-4 md:bottom-6 md:right-6 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white text-tinta border border-linha shadow-lg transition-all duration-300 hover:border-rosa hover:text-rosa-forte active:scale-95 ${
        visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110" />
    </button>
  )
}