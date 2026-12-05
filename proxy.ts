import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { jwtVerify } from "jose"
import { chaveJwt } from "@/lib/jwt"
import { adminDaSessao, caminhoSecretoAdmin } from "@/lib/sessao-admin"

// (Next 16: "proxy" é o novo nome do antigo "middleware")

async function clienteLogado(token: string | undefined) {
  if (!token) return false
  try {
    await jwtVerify(token, chaveJwt())
    return true
  } catch {
    return false
  }
}

// Resposta "não encontrado", igual a de qualquer endereço que não existe
function naoEncontrado(request: NextRequest, api: boolean) {
  if (api) return NextResponse.json({ error: "Não encontrado." }, { status: 404 })
  return NextResponse.rewrite(new URL("/pagina-inexistente", request.url), { status: 404 })
}

// APIs que só o admin pode chamar
function apiExclusivaAdmin(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/admin/auth/")) return false // login/logout ficam abertos
  if (pathname.startsWith("/api/admin/")) return true
  if (pathname === "/api/tiny/oauth") return true // conectar a conta do Tiny
  if (pathname.startsWith("/api/testar-estoque-tiny")) return true
  if (pathname.startsWith("/api/produtos") && method !== "GET" && method !== "HEAD") return true
  return false
}

const semIndexacao = (res: NextResponse) => {
  res.headers.set("X-Robots-Tag", "noindex, nofollow")
  return res
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const tokenAdmin = request.cookies.get("admin_token")?.value

  // ---------------------------------------------------------------
  // 1. APIs administrativas: para quem não é admin, elas "não existem"
  // ---------------------------------------------------------------
  if (apiExclusivaAdmin(pathname, request.method)) {
    if (!(await adminDaSessao(tokenAdmin))) return naoEncontrado(request, true)
    return NextResponse.next()
  }

  // ---------------------------------------------------------------
  // 2. Painel no endereço secreto (camuflagem)
  // ---------------------------------------------------------------
  const secreto = caminhoSecretoAdmin() // ex.: "/painel-k7f3q9x2" (ou "/admin" sem ADMIN_PATH)
  const camuflado = secreto !== "/admin"
  const ehCaminhoAdmin = pathname === "/admin" || pathname.startsWith("/admin/")

  // Com endereço secreto ativo, /admin passa a "não existir"
  if (camuflado && ehCaminhoAdmin) return naoEncontrado(request, false)

  if (pathname === secreto || pathname.startsWith(`${secreto}/`)) {
    const sub = pathname.slice(secreto.length) || "/"
    const ehAdmin = Boolean(await adminDaSessao(tokenAdmin))

    // Entrada do painel: vai para o login ou para o painel
    if (sub === "/") {
      return NextResponse.redirect(new URL(`${secreto}/${ehAdmin ? "dashboard" : "login"}`, request.url))
    }
    if (sub.startsWith("/dashboard") && !ehAdmin) {
      const resposta = NextResponse.redirect(new URL(`${secreto}/login`, request.url))
      // sessão inválida (senha trocada, conta removida...): limpa o cookie
      if (tokenAdmin) resposta.cookies.delete("admin_token")
      return resposta
    }
    if (sub.startsWith("/login") && ehAdmin) {
      return NextResponse.redirect(new URL(`${secreto}/dashboard`, request.url))
    }

    // Serve a página real (/admin/...) mantendo o endereço secreto na barra
    if (camuflado) {
      return semIndexacao(NextResponse.rewrite(new URL(`/admin${sub}${search}`, request.url)))
    }
    return semIndexacao(NextResponse.next())
  }

  // ---------------------------------------------------------------
  // 3. Área do cliente
  // ---------------------------------------------------------------
  if (pathname.startsWith("/perfil") || pathname.startsWith("/login")) {
    const logado = await clienteLogado(request.cookies.get("cliente_token")?.value)

    if (pathname.startsWith("/perfil") && !logado) {
      return NextResponse.redirect(new URL("/login", request.url))
    }

    if (pathname.startsWith("/login") && logado) {
      const destino = new URL(request.nextUrl.searchParams.get("redirect") || "/catalogo", request.url)
      // Só redireciona dentro do próprio site
      if (destino.origin !== request.nextUrl.origin) {
        return NextResponse.redirect(new URL("/catalogo", request.url))
      }
      return NextResponse.redirect(destino)
    }
  }

  return NextResponse.next()
}

export const config = {
  // Roda em todas as páginas e APIs (o endereço secreto do painel vem do .env
  // e não pode ser escrito aqui), menos arquivos estáticos
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|txt|xml|woff2?)$).*)"],
}
