"use client"

import { useState, useEffect } from "react"
import { Lock, Mail, Loader2 } from "lucide-react"
import Logo from "@/components/Logo"

export default function PaginaLoginAdmin() {
  // Mesmo tema escolhido no painel (ou o do sistema)
  const [temaEscuro, setTemaEscuro] = useState(false)
  useEffect(() => {
    try {
      const salvo = localStorage.getItem("jk-admin-tema")
      setTemaEscuro(salvo ? salvo === "escuro" : window.matchMedia("(prefers-color-scheme: dark)").matches)
    } catch {}
  }, [])

  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setCarregando(true)

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password: senha,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Erro ao realizar login administrativo.")
      }

      // Redireciona diretamente para o painel principal do admin
      window.location.href = `/${window.location.pathname.split("/")[1]}/dashboard`
    } catch (err: any) {
      setErro(err.message)
    } finally {
      setCarregando(false)
    }
  }

  return (
    /* O fixed inset-0 z-[999] cobre qualquer Header ou Footer do layout principal */
    <div style={{ colorScheme: temaEscuro ? "dark" : "light" }} className={`${temaEscuro ? "tema-escuro " : ""}fixed inset-0 z-[999] w-screen h-screen bg-[#faf7fc] escuro:bg-[#120f1a] flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="w-full max-w-md bg-white escuro:bg-[#1c1828] rounded-[28px] border border-linha escuro:border-[#372f47] p-8 shadow-[0_30px_80px_-40px_rgba(109,63,192,0.45)] space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center pb-2">
            <Logo tamanho="lg" />
          </div>
          <h1 className="text-2xl font-bold text-tinta escuro:text-[#f1ecf8]">Painel da loja</h1>
          <p className="text-sm text-tinta-suave escuro:text-[#b6adc8]">Entre com o e-mail e a senha de administrador.</p>
        </div>

        {erro && (
          <div className="bg-[#fdf0f6] escuro:bg-[#3a1d2c] border border-rose-500/20 text-rosa-forte escuro:text-[#ff7fae] text-xs font-semibold p-3 rounded-xl text-center">
            {erro}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">E-mail do Administrador</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-tinta-suave escuro:text-[#b6adc8]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-xl bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] py-2.5 pl-10 pr-4 text-sm text-tinta escuro:text-[#f1ecf8] placeholder-tinta-suave/70 focus:outline-none focus:border-rosa transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-tinta escuro:text-[#f1ecf8] mb-1">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-tinta-suave escuro:text-[#b6adc8]" />
              <input
                type="password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#faf7fc] escuro:bg-[#120f1a] border border-linha escuro:border-[#372f47] py-2.5 pl-10 pr-4 text-sm text-tinta escuro:text-[#f1ecf8] placeholder-tinta-suave/70 focus:outline-none focus:border-rosa transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rosa-forte py-3 text-sm font-bold text-white hover:bg-[#b0164f] transition-colors disabled:opacity-50 shadow-lg shadow-rose-600/20"
          >
            {carregando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Autenticando...
              </>
            ) : (
              "Acessar Painel"
            )}
          </button>
        </form>
      </div>
    </div>
  )
}