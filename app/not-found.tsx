import Link from "next/link"
import { Search, ArrowRight } from "lucide-react"
import { Nuvem, Estrela, Balao } from "@/components/Enfeites"

// Página "não encontrado" de qualquer endereço que não existe.
// (Também é o que aparece em /admin, para o painel não ser descoberto.)
export default function NaoEncontrado() {
  return (
    <section className="relative overflow-hidden bg-[#fdf6fa]">
      <Nuvem className="absolute -left-6 top-10 w-32 animate-flutuar-lento opacity-90" />
      <Nuvem className="absolute right-6 top-24 hidden w-28 animate-flutuar opacity-80 md:block" />
      <Balao className="absolute bottom-16 right-[12%] hidden w-12 animate-balao md:block" cor="#81d4fa" />
      <Estrela className="absolute left-[18%] top-[45%] w-6 animate-piscar-estrela" />

      <div className="layout-container relative flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <p className="font-display text-7xl font-bold text-rosa md:text-8xl">404</p>
        <h1 className="mt-3 text-2xl font-bold text-tinta md:text-3xl">Ops! Essa página saiu para brincar</h1>
        <p className="mt-2 max-w-md text-tinta-suave">
          O endereço que você abriu não existe ou mudou de lugar. Que tal dar uma olhada nas nossas roupinhas?
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/catalogo" className="btn-primario px-6 py-3">
            Ver produtos <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/" className="btn-secundario px-6 py-3">
            <Search className="h-4 w-4" /> Página inicial
          </Link>
        </div>
      </div>
    </section>
  )
}
