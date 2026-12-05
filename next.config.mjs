/** @type {import('next').NextConfig} */

// Cabeçalhos de segurança enviados em todas as páginas
const cabecalhosSeguranca = [
  // Não deixa o site ser aberto dentro de outro site (golpe de "clique falso")
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  // O navegador não "adivinha" o tipo de arquivo
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Ao clicar num link externo, envia só o domínio (não o endereço completo)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Câmera só para o próprio site (foto de produto no painel); sem microfone/localização
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  // Em produção: sempre HTTPS
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
]

const nextConfig = {
  // Não anuncia "X-Powered-By: Next.js"
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosSeguranca }]
  },
}

export default nextConfig
