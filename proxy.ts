import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { jwtVerify } from "jose"
import { chaveJwt } from "@/lib/jwt"

async function validarToken(token: string | undefined) {
  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, chaveJwt())
    return payload
  } catch (error) {
    return null
  }
}

// APIs que só o admin pode chamar
function apiExclusivaAdmin(pathname: string, method: string): boolean {
  // Login/logout do admin ficam abertos
  if (pathname.startsWith("/api/admin/auth/")) return false
  if (pathname.startsWith("/api/admin/")) return true
  // Conectar a conta do Tiny (o callback é protegido pelo "state" do OAuth)
  if (pathname === "/api/tiny/oauth") return true
  if (pathname.startsWith("/api/testar-estoque-tiny")) return true
  // Produtos: leitura é pública, alteração é só do admin
  if (pathname.startsWith("/api/produtos") && method !== "GET" && method !== "HEAD") return true
  return false
}

// (Next 16: "proxy" é o novo nome do antigo "middleware")
export async function proxy(request: NextRequest) {
  const tokenCliente = request.cookies.get("cliente_token")?.value
  const tokenAdmin = request.cookies.get("admin_token")?.value
  const pathname = request.nextUrl.pathname

  // Valida a assinatura e expiração dos tokens
  const payloadCliente = await validarToken(tokenCliente)
  const payloadAdmin = await validarToken(tokenAdmin)
  const ehAdmin = payloadAdmin?.role === "ADMIN"

  // 0. APIS ADMINISTRATIVAS
  if (apiExclusivaAdmin(pathname, request.method)) {
    if (!ehAdmin) {
      return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 401 })
    }
    return NextResponse.next()
  }

  // 1. ROTAS ADMINISTRATIVAS
  if (pathname.startsWith("/admin/dashboard")) {
    if (!ehAdmin) {
      const urlLoginAdmin = new URL("/admin/login", request.url)
      return NextResponse.redirect(urlLoginAdmin)
    }
  }

  if (pathname === "/admin/login" && ehAdmin) {
    const urlDashboard = new URL("/admin/dashboard", request.url)
    return NextResponse.redirect(urlDashboard)
  }

  // 2. ROTAS DE CLIENTE
  if (pathname.startsWith("/perfil") && !payloadCliente) {
    const urlLogin = new URL("/login", request.url)
    return NextResponse.redirect(urlLogin)
  }

  if (pathname.startsWith("/login") && payloadCliente) {
    const redirectParam = request.nextUrl.searchParams.get("redirect")
    const urlDestino = new URL(redirectParam || "/catalogo", request.url)

    // Só redireciona dentro do próprio site
    if (urlDestino.origin !== request.nextUrl.origin) {
      return NextResponse.redirect(new URL("/catalogo", request.url))
    }

    return NextResponse.redirect(urlDestino)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/perfil/:path*",
    "/login",
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/tiny/oauth",
    "/api/testar-estoque-tiny/:path*",
    "/api/produtos/:path*",
  ],
}
