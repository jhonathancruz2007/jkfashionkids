"use client"

import { useSelectedLayoutSegment } from "next/navigation"
import type { ReactNode } from "react"

// Mostra o conteúdo só nas páginas da loja. No painel o topo, o rodapé e a
// sacola da loja não aparecem. Usa a rota real ("admin"), e não o endereço
// da barra, porque o painel é servido num endereço secreto.
export default function SomenteLoja({ children }: { children: ReactNode }) {
  const segmento = useSelectedLayoutSegment()
  if (segmento === "admin") return null
  return <>{children}</>
}
