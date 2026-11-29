"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { User, MapPin, Loader2, Save, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function EditarPerfil() {
  const router = useRouter()
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState("")
  const [form, setForm] = useState({
    nome: "",
    email: "",
    telefone: "",
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "",
    estado: "",
    complemento: "",
  })

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch("/api/cliente/perfil")
        if (res.ok) {
          const data = await res.json()
          if (data.cliente) {
            setForm({
              nome: data.cliente.nome || "",
              email: data.cliente.email || "",
              telefone: data.cliente.telefone || "",
              cep: data.cliente.cep || "",
              rua: data.cliente.rua || "",
              numero: data.cliente.numero || "",
              bairro: data.cliente.bairro || "",
              cidade: data.cliente.cidade || "",
              estado: data.cliente.estado || "",
              complemento: data.cliente.complemento || "",
            })
          }
        }
      } catch (e) {
        console.error(e)
      } finally {
        setCarregando(false)
      }
    }
    carregar()
  }, [])

  const formatarTelefone = (valor: string) => {
    return valor
      .replace(/\D/g, "")
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2")
      .replace(/(-\d{4})\d+?$/, "$1")
  }

  const formatarCep = (valor: string) => {
    return valor
      .replace(/\D/g, "")
      .replace(/(\d{5})(\d)/, "$1-$2")
      .replace(/(-\d{3})\d+?$/, "$1")
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    let valorFormatado = value

    if (name === "telefone") valorFormatado = formatarTelefone(value)
    if (name === "cep") {
      valorFormatado = formatarCep(value)
      buscarCep(value)
    }

    setForm({ ...form, [name]: valorFormatado })
  }

  const buscarCep = async (cepValue: string) => {
    const cepLimpo = cepValue.replace(/\D/g, "")
    if (cepLimpo.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
        const data = await res.json()
        if (!data.erro) {
          setForm((prev) => ({
            ...prev,
            rua: data.logradouro || prev.rua,
            bairro: data.bairro || prev.bairro,
            cidade: data.localidade || prev.cidade,
            estado: data.uf || prev.estado,
          }))
        }
      } catch (e) {
        console.error("Erro ao buscar CEP", e)
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setSalvando(true)

    try {
      const res = await fetch("/api/cliente/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Erro ao salvar dados.")
      }

      router.push("/perfil")
    } catch (err: any) {
      setErro(err.message)
    } finally {
      setSalvando(false)
    }
  }

  if (carregando) {
    return (
      <div className="flex h-[60vh] items-center justify-center bg-[#faf7fc]">
        <Loader2 className="h-8 w-8 animate-spin text-rosa-forte" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#faf7fc] py-10 font-sans text-tinta">
      <div className="mx-auto max-w-xl px-4">
        <Link
          href="/perfil"
          className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-tinta-suave hover:text-rosa-forte transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao Perfil
        </Link>

        <div className="space-y-6 rounded-3xl border border-linha/80 bg-white p-7 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2.5 text-xl font-extrabold text-tinta tracking-tight">
              <User className="h-6 w-6 text-rosa-forte" /> Editar Perfil
            </h1>
            <p className="mt-1 text-xs text-tinta-suave">
              Atualize suas informações pessoais e endereço de entrega.
            </p>
          </div>

          {erro && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-center text-xs font-semibold text-rosa-forte shadow-sm">
              {erro}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-tinta">
                  Nome Completo
                </label>
                <input
                  type="text"
                  name="nome"
                  required
                  value={form.nome}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-tinta-suave">
                  E-mail
                </label>
                <input
                  type="email"
                  name="email"
                  disabled
                  value={form.email}
                  className="w-full cursor-not-allowed rounded-2xl border border-linha bg-[#f3eef8] p-3 text-sm text-tinta-suave"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-tinta">
                Telefone / WhatsApp
              </label>
              <input
                type="text"
                name="telefone"
                required
                maxLength={15}
                placeholder="(00) 00000-0000"
                value={form.telefone}
                onChange={handleChange}
                className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
              />
            </div>

            <div className="border-t border-linha pt-5">
              <h2 className="mb-3.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-tinta-suave">
                <MapPin className="h-4 w-4 text-rosa-forte" /> Endereço de Entrega
              </h2>

              <div className="mb-3.5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    CEP
                  </label>
                  <input
                    type="text"
                    name="cep"
                    required
                    maxLength={9}
                    placeholder="00000-000"
                    value={form.cep}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    Rua / Logradouro
                  </label>
                  <input
                    type="text"
                    name="rua"
                    required
                    value={form.rua}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
              </div>

              <div className="mb-3.5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    Número
                  </label>
                  <input
                    type="text"
                    name="numero"
                    required
                    value={form.numero}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    Bairro
                  </label>
                  <input
                    type="text"
                    name="bairro"
                    required
                    value={form.bairro}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
              </div>

              <div className="mb-3.5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    Cidade
                  </label>
                  <input
                    type="text"
                    name="cidade"
                    required
                    value={form.cidade}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-tinta">
                    Estado (UF)
                  </label>
                  <input
                    type="text"
                    name="estado"
                    required
                    maxLength={2}
                    placeholder="SP"
                    value={form.estado}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta uppercase placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-tinta">
                  Complemento (Opcional)
                </label>
                <input
                  type="text"
                  name="complemento"
                  placeholder="Apt, Bloco, Casa..."
                  value={form.complemento}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-linha bg-[#faf7fc] p-3 text-sm text-tinta placeholder-neutral-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa-forte/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-rosa-forte py-3.5 text-xs font-extrabold text-white shadow-sm transition-all hover:bg-[#b0164f] hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:hover:scale-100 cursor-pointer"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Salvando alterações...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Salvar Alterações
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}