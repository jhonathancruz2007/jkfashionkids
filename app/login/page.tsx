"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link"
import { Nuvem, Balao, Estrela, Coracao } from "@/components/Enfeites";
import { ArrowLeft, Lock, Mail, User, Loader2, Sparkles, Eye, EyeOff, ShoppingBag, ShieldCheck } from "lucide-react";

function FormularioLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectParam = searchParams.get("redirect") || searchParams.get("redirectTo");
  // Só aceita caminhos do próprio site ("//outro-site.com" e "/\outro" levariam para fora)
  const redirectUrl =
    redirectParam && /^\/(?![\/\\])/.test(redirectParam) ? redirectParam : "/catalogo";

  const [isCadastro, setIsCadastro] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [checandoSessao, setChecandoSessao] = useState(true);

  const verificarPerfilIncompleto = (usuario: any) => {
    return !usuario?.telefone || !usuario?.cep;
  };

  useEffect(() => {
    async function verificarAutenticacao() {
      try {
        const res = await fetch("/api/cliente/perfil");
        if (res.ok) {
          const data = await res.json();
          const usuario = data.cliente || data.user || data;

          if (usuario?.email) {
            if (verificarPerfilIncompleto(usuario)) {
              router.replace("/perfil/completar");
            } else {
              router.replace(redirectUrl);
            }
            return;
          }
        }
      } catch (err) {
        console.error("Erro ao verificar sessão:", err);
      } finally {
        setChecandoSessao(false);
      }
    }

    verificarAutenticacao();
  }, [router, redirectUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");

    if (isCadastro && !nome.trim()) {
      setErro("Por favor, informe seu nome completo.");
      return;
    }

    // Senha nova precisa de 8+ caracteres; no login, contas antigas com
    // senha menor continuam entrando normalmente
    if (isCadastro && senha.length < 8) {
      setErro("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (!senha) {
      setErro("Informe sua senha.");
      return;
    }

    setCarregando(true);

    const payload = isCadastro
      ? { acao: "cadastro", nome: nome.trim(), email: email.trim(), senha }
      : { acao: "login", email: email.trim(), senha };

    try {
      const res = await fetch("/api/cliente/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Ocorreu um erro ao processar a requisição.");
      }

      if (isCadastro) {
        window.location.href = "/perfil/completar";
        return;
      }

      const perfilRes = await fetch("/api/cliente/perfil");
      if (perfilRes.ok) {
        const perfilData = await perfilRes.json();
        const usuario = perfilData.cliente || perfilData.user || perfilData;

        if (verificarPerfilIncompleto(usuario)) {
          window.location.href = "/perfil/completar";
          return;
        }
      }

      window.location.href = redirectUrl;
    } catch (err: any) {
      setErro(err.message || "Ocorreu um erro ao processar sua solicitação.");
      setCarregando(false);
    }
  };

  if (checandoSessao) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 bg-[#faf7fc]/70">
        <Loader2 className="h-8 w-8 animate-spin text-rosa-forte" />
        <p className="text-xs font-semibold text-tinta-suave">Verificando sessão...</p>
      </div>
    );
  }

  return (
    <div className="flex justify-center bg-[#fdf6fa] px-4 py-8 lg:py-14 font-sans text-tinta relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-10 left-[-8%] w-[600px] h-[600px] bg-ceu/20 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/3 right-[-8%] w-[600px] h-[600px] bg-rosa/20 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-[500px] h-[500px] bg-rosa-forte/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Container Principal Ampliado */}
      <div className="w-full max-w-5xl space-y-4 relative z-10">
        <Link
          href="/catalogo"
          className="inline-flex items-center gap-2 text-xs font-bold text-tinta-suave hover:text-rosa-forte transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao Catálogo
        </Link>

        {/* Outer Layout Container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white rounded-[32px] p-3 sm:p-4 lg:p-5 border border-linha shadow-[0_30px_80px_-40px_rgba(109,63,192,0.45)]">
          
          {/* Coluna Esquerda: Limpa com Cores Vibrantes */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between h-full p-8 sm:p-10 rounded-[26px] bg-gradient-to-br from-rosa-forte via-[#b5378f] to-lilas-forte text-white relative overflow-hidden group min-h-[520px]">
            
            {/* Detalhes visuais sutis no fundo */}
            <div className="absolute -top-12 -right-12 w-56 h-56 bg-amber-300/20 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-700 pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-60 h-60 bg-lilas-forte/40 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-10 -right-10 h-48 w-48 rounded-full bg-ceu/40 blur-2xl pointer-events-none" />
            <Nuvem className="absolute left-10 top-[66%] w-28 animate-flutuar-lento opacity-90" />
            <Balao className="absolute right-12 top-[58%] w-12 animate-balao" cor="#ffd54f" />
            <Balao className="absolute right-28 top-[63%] w-10 animate-balao" cor="#81d4fa" style={{ animationDelay: "1.4s" }} />
            <Estrela className="absolute left-[48%] top-[72%] w-6 animate-piscar-estrela" />
            <Coracao className="absolute right-10 top-10 w-7 animate-flutuar" cor="#f8bbd0" />

            <div className="space-y-6 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/20 text-white text-xs font-bold w-fit backdrop-blur-md shadow-xs border border-white/20">
                <Sparkles className="h-4 w-4 text-amber-200" /> JK Fashion Kids
              </div>
              <h2 className="text-3xl xl:text-4xl font-black tracking-tight leading-tight">
                Que bom ter você por aqui!
              </h2>
              <p className="text-sm xl:text-base text-white/90 leading-relaxed font-medium max-w-md">
                Com a sua conta você acompanha seus pedidos, guarda seus favoritos e finaliza as próximas compras bem mais rápido.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-12 relative z-10 pt-6 border-t border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-white/15 backdrop-blur-md">
                  <ShoppingBag className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Seus pedidos</h3>
                  <p className="text-xs text-white/80">Acompanhe cada etapa</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-white/15 backdrop-blur-md">
                  <ShieldCheck className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Compra segura</h3>
                  <p className="text-xs text-white/80">Seus dados protegidos</p>
                </div>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Formulário */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none lg:p-4">
            <div className="rounded-3xl bg-white p-5 sm:p-8">
              <div className="text-center space-y-2 mb-6">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fdf0f6] text-rosa-forte">
                  <Sparkles className="h-6 w-6 text-rosa-forte" />
                </div>
                <h1 className="text-2xl font-black text-tinta tracking-tight">
                  {isCadastro ? "Criar sua conta" : "Entrar na sua conta"}
                </h1>
                <p className="text-xs text-tinta-suave font-medium">
                  {isCadastro
                    ? "Preencha os dados abaixo para começar suas compras."
                    : "Use seu e-mail e senha para continuar."}
                </p>
              </div>

              {erro && (
                <div className="mb-5 rounded-2xl border border-red-200 bg-red-50/80 p-3.5 text-center text-xs font-bold text-rosa-forte transition-all">
                  {erro}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {isCadastro && (
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-tinta">
                      Nome Completo
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-tinta-suave">
                        <User className="h-4 w-4" />
                      </span>
                      <input
                        type="text"
                        required
                        disabled={carregando}
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        className="w-full rounded-2xl border border-linha bg-[#faf7fc]/50 py-3 pl-10 pr-4 text-xs font-semibold text-tinta placeholder-stone-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa/20 disabled:opacity-60"
                        placeholder="Seu nome completo"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-tinta">
                    E-mail
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-tinta-suave">
                      <Mail className="h-4 w-4" />
                    </span>
                    <input
                      type="email"
                      required
                      disabled={carregando}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-2xl border border-linha bg-[#faf7fc]/50 py-3 pl-10 pr-4 text-xs font-semibold text-tinta placeholder-stone-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa/20 disabled:opacity-60"
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-tinta">
                    Senha
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-tinta-suave">
                      <Lock className="h-4 w-4" />
                    </span>
                    <input
                      type={mostrarSenha ? "text" : "password"}
                      required
                      disabled={carregando}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      className="w-full rounded-2xl border border-linha bg-[#faf7fc]/50 py-3 pl-10 pr-10 text-xs font-semibold text-tinta placeholder-stone-400 transition-all focus:border-rosa-forte focus:bg-white focus:outline-none focus:ring-2 focus:ring-rosa/20 disabled:opacity-60"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha(!mostrarSenha)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-tinta-suave hover:text-tinta-suave transition-colors"
                      aria-label={mostrarSenha ? "Ocultar senha" : "Exibir senha"}
                    >
                      {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={carregando}
                  className="btn-primario w-full mt-3 py-3.5 text-base"
                >
                  {carregando ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Processando...
                    </>
                  ) : isCadastro ? (
                    "Criar Conta"
                  ) : (
                    "Entrar na conta"
                  )}
                </button>
              </form>

              <div className="mt-6 text-center border-t border-linha pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setErro("");
                    setIsCadastro(!isCadastro);
                  }}
                  className="text-xs font-bold text-rosa-forte hover:text-rosa-forte transition-colors cursor-pointer"
                >
                  {isCadastro ? (
                    <>Já tem uma conta? <span className="underline underline-offset-4">Entrar</span></>
                  ) : (
                    <>Não tem uma conta? <span className="underline underline-offset-4">Cadastre-se</span></>
                  )}
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default function PaginaLogin() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[70vh] items-center justify-center bg-[#faf7fc]/70">
          <Loader2 className="h-8 w-8 animate-spin text-rosa-forte" />
        </div>
      }
    >
      <FormularioLogin />
    </Suspense>
  );
}
