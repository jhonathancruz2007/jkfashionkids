// Logo "JK Fashion KIDS" com as letras coloridas da marca.
// tamanho: "sm" (topo no celular), "md" (topo), "lg" (rodapé)

const LETRAS: [string, string][] = [
  ["J", "#81d4fa"],
  ["K", "#f48fb1"],
  [" ", ""],
  ["F", "#ff8a65"],
  ["a", "#ce93d8"],
  ["s", "#a5d6a7"],
  ["h", "#f06292"],
  ["i", "#4fc3f7"],
  ["o", "#ffd54f"],
  ["n", "#b39ddb"],
]

const TAMANHOS = {
  sm: { texto: "text-[1.35rem]", selo: "text-[9px] px-1.5", traco: "1.1px" },
  md: { texto: "text-[1.65rem]", selo: "text-[10px] px-2", traco: "1.3px" },
  lg: { texto: "text-[2.2rem]", selo: "text-xs px-2.5", traco: "1.6px" },
}

export default function Logo({ tamanho = "md" }: { tamanho?: keyof typeof TAMANHOS }) {
  const t = TAMANHOS[tamanho]
  return (
    <span className="group/logo inline-flex items-center gap-1.5 select-none" aria-label="JK Fashion Kids">
      <span
        aria-hidden="true"
        className={`letras-pulam font-display font-bold leading-none tracking-tight ${t.texto}`}
        style={{ WebkitTextStroke: `${t.traco} #2a2340`, paintOrder: "stroke fill" }}
      >
        {LETRAS.map(([letra, cor], i) =>
          letra === " " ? (
            <span key={i} className="w-1.5" />
          ) : (
            // atraso escalonado: as letras pulam em "onda", uma após a outra
            <span key={i} style={{ color: cor, animationDelay: `${i * 90}ms` }}>
              {letra}
            </span>
          )
        )}
      </span>
      <span
        aria-hidden="true"
        className={`selo-balanca inline-block rounded-full bg-rosa-forte py-0.5 font-black uppercase tracking-[0.18em] text-white ${t.selo}`}
      >
        Kids
      </span>
    </span>
  )
}
