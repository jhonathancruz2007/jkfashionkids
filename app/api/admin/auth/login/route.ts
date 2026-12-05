import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { assinarTokenAdmin, opcoesCookieAdmin } from "@/lib/jwt"
import { ipDaRequisicao, limiteLoginAdmin, tempoAmigavel, verificarLimite } from "@/lib/ratelimit"

export const dynamic = "force-dynamic"

// Hash de uma senha qualquer, usado quando o e-mail não existe: assim a
// resposta demora o mesmo tempo e não revela quais e-mails estão cadastrados.
const HASH_FALSO = bcrypt.hashSync("senha-ficticia-para-tempo-constante", 10)

// Mensagem única para qualquer falha (não diz se o e-mail existe ou se é admin)
const ERRO_LOGIN = "E-mail ou senha incorretos."

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const email = String(body?.email || "").trim().toLowerCase()
    const senha = String(body?.password || body?.senha || "")

    if (!email || !senha) {
      return NextResponse.json({ error: "Informe o e-mail e a senha." }, { status: 400 })
    }

    // Limite: 5 tentativas a cada 15 minutos por IP e por e-mail
    const limite = await verificarLimite(limiteLoginAdmin, `ip:${ipDaRequisicao(request)}`, `email:${email}`)
    if (!limite.permitido) {
      return NextResponse.json(
        { error: `Muitas tentativas. Tente de novo em ${tempoAmigavel(limite.tenteEmSegundos)}.` },
        { status: 429, headers: { "Retry-After": String(limite.tenteEmSegundos) } }
      )
    }

    const usuario = await prisma.cliente.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    })

    // Confere a senha sempre (mesmo sem usuário) para o tempo de resposta não variar
    const salva = usuario?.senha || ""
    const ehHash = salva.startsWith("$2a$") || salva.startsWith("$2b$")
    const senhaConfere = ehHash
      ? await bcrypt.compare(senha, salva)
      : (await bcrypt.compare(senha, HASH_FALSO), Boolean(salva) && senha === salva)

    const ehAdmin = String(usuario?.role || "").toUpperCase() === "ADMIN"
    if (!usuario || !senhaConfere || !ehAdmin) {
      return NextResponse.json({ error: ERRO_LOGIN }, { status: 401 })
    }

    // Senha antiga guardada em texto puro: converte para hash seguro agora
    let senhaFinal = salva
    if (!ehHash) {
      senhaFinal = await bcrypt.hash(senha, 10)
      await prisma.cliente
        .update({ where: { id: usuario.id }, data: { senha: senhaFinal } })
        .catch((e) => console.error("Não foi possível converter a senha do admin para hash:", e))
    }

    const token = await assinarTokenAdmin({ id: usuario.id, email: usuario.email, senha: senhaFinal })

    const response = NextResponse.json({
      sucesso: true,
      user: { nome: usuario.nome, email: usuario.email },
    })
    response.cookies.set("admin_token", token, opcoesCookieAdmin())
    return response
  } catch (error) {
    console.error("Erro no login do admin:", error)
    return NextResponse.json({ error: "Erro interno no servidor." }, { status: 500 })
  }
}
