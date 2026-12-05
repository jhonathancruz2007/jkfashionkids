import { NextResponse } from "next/server"
import { opcoesCookieAdmin } from "@/lib/jwt"

export async function POST() {
  const response = NextResponse.json({ ok: true, message: "Logout do admin realizado com sucesso." })
  // Apaga o cookie com as mesmas opções com que foi criado
  response.cookies.set("admin_token", "", { ...opcoesCookieAdmin(0), expires: new Date(0) })
  return response
}
