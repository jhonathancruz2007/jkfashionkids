"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

// Mostra o conteúdo só nas páginas da loja. No painel (/admin) o topo,
// o rodapé e a sacola da loja não aparecem.
export default function SomenteLoja({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith("/admin")) return null
  return <>{children}</>
}
