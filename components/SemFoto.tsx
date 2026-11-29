import { Shirt } from "lucide-react"

// Usado quando o produto ainda não tem foto (ou só tem uma imagem
// provisória). Fica no lugar do quadro cinza "300 x 300".
export default function SemFoto({ compacto = false }: { compacto?: boolean }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#e1f5fe] via-[#fdf2f8] to-[#fff8e1] text-tinta-suave">
      <span className={`flex items-center justify-center rounded-full bg-white/80 shadow-sm ${compacto ? "h-10 w-10" : "h-16 w-16"}`}>
        <Shirt className={`${compacto ? "h-5 w-5" : "h-8 w-8"} text-lilas-forte/70`} aria-hidden="true" />
      </span>
      <span className={`font-semibold ${compacto ? "text-[11px]" : "text-sm"}`}>Foto em breve</span>
    </div>
  )
}
