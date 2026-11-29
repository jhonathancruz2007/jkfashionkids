"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCarrinho } from "@/lib/carrinho-context";
import { Store, Truck, ArrowLeft, ArrowRight, MapPin, Loader2, AlertCircle, Tag } from "lucide-react";

interface ItemCarrinho {
  id?: string | number;
  produtoId?: string | number;
  slug?: string;
  nome: string;
  preco: number;
  precoOriginal?: number;
  quantidade: number;
  tamanho: string;
  cor?: string | null;
  imagem?: string;
  imagemUrl?: string;
}

interface Endereco {
  cep: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  complemento: string;
}

interface Cliente {
  nome?: string;
  name?: string;
  email?: string;
  telefone?: string;
  cep?: string;
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  complemento?: string;
  endereco?: Partial<Endereco>;
}

const formatador = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function mascararCEP(valor: string) {
  return valor
    .replace(/\D/g, "")
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");
}

export default function PaginaConfirmacao() {
  const {
    itens = [],
    valorTotal = 0,
    carregandoCarrinho,
  } = useCarrinho();
  const router = useRouter();

  const secaoFormularioRef = useRef<HTMLDivElement>(null);

  // Padronizado para "entrega" para exibir e validar o CEP de imediato
  const [tipoEntrega, setTipoEntrega] = useState<"retirada" | "entrega">("entrega");
  const [valorFrete, setValorFrete] = useState(0);
  const [calculandoFrete, setCalculandoFrete] = useState(false);
  const [processandoPagamento, setProcessandoPagamento] = useState(false);

  const [carregandoCep, setCarregandoCep] = useState(false);
  const [erroCep, setErroCep] = useState("");

  const [errosCampos, setErrosCampos] = useState<{ cep?: string; numero?: string }>({});

  const [clienteLogado, setClienteLogado] = useState<Cliente | null>(null);

  const [endereco, setEndereco] = useState<Endereco>({
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "",
    estado: "",
    complemento: "",
  });

  const subtotalComDesconto = valorTotal || itens.reduce((acc: number, item: ItemCarrinho) => acc + item.preco * item.quantidade, 0);

  const subtotalOriginal = itens.reduce((acc: number, item: ItemCarrinho) => {
    const precoBase = item.precoOriginal && item.precoOriginal > item.preco
      ? item.precoOriginal
      : item.preco;
    return acc + precoBase * item.quantidade;
  }, 0);

  const totalDesconto = Math.max(0, subtotalOriginal - subtotalComDesconto);
  const totalFinal = subtotalComDesconto + valorFrete;

  const calcularFretePorDistancia = useCallback(async (cepDestino: string) => {
    const cepLimpo = cepDestino.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    setCalculandoFrete(true);
    try {
      const response = await fetch(`/api/calcular-frete?cep=${cepLimpo}`);
      const data = await response.json();

      if (data && typeof data.valorFrete === "number") {
        setValorFrete(data.valorFrete);
      } else {
        setValorFrete(15.0);
      }
    } catch (error) {
      console.error("Erro ao calcular o frete por distância:", error);
      setValorFrete(15.0);
    } finally {
      setCalculandoFrete(false);
    }
  }, []);

  useEffect(() => {
    async function carregarPerfilCliente() {
      try {
        const response = await fetch("/api/cliente/perfil");
        if (response.ok) {
          const data = await response.json();
          const usuario: Cliente = data.cliente || data.user || data;
          setClienteLogado(usuario);

          const cepCadastrado = usuario.cep || usuario.endereco?.cep || "";
          const enderecoFormatado: Endereco = {
            cep: cepCadastrado ? mascararCEP(cepCadastrado) : "",
            rua: usuario.rua || usuario.endereco?.rua || "",
            numero: usuario.numero || usuario.endereco?.numero || "",
            bairro: usuario.bairro || usuario.endereco?.bairro || "",
            cidade: usuario.cidade || usuario.endereco?.cidade || "",
            estado: usuario.estado || usuario.endereco?.estado || "",
            complemento: usuario.complemento || usuario.endereco?.complemento || "",
          };

          setEndereco(enderecoFormatado);

          // Calcula o frete e atualiza os dados completos se houver CEP
          if (cepCadastrado) {
            calcularFretePorDistancia(cepCadastrado);

            // Se falta rua no perfil, busca via ViaCEP
            if (!enderecoFormatado.rua && cepCadastrado.replace(/\D/g, "").length === 8) {
              fetch(`https://viacep.com.br/ws/${cepCadastrado.replace(/\D/g, "")}/json/`)
                .then((res) => res.json())
                .then((viacepData) => {
                  if (!viacepData.erro) {
                    setEndereco((prev) => ({
                      ...prev,
                      rua: viacepData.logradouro || "",
                      bairro: viacepData.bairro || "",
                      cidade: viacepData.localidade || "",
                      estado: viacepData.uf || "",
                    }));
                  }
                })
                .catch(console.error);
            }
          }
        }
      } catch (error) {
        console.error("Erro ao carregar endereço do perfil do cliente:", error);
      }
    }

    carregarPerfilCliente();
  }, [calcularFretePorDistancia]);

  const buscarCep = async (cepDigitado: string) => {
    const cepLimpo = cepDigitado.replace(/\D/g, "");
    setEndereco((prev) => ({ ...prev, cep: cepDigitado }));

    if (errosCampos.cep) {
      setErrosCampos((prev) => ({ ...prev, cep: undefined }));
    }

    if (cepLimpo.length === 8) {
      setCarregandoCep(true);
      setErroCep("");

      try {
        const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
        const data = await response.json();

        if (data.erro) {
          setErroCep("CEP não encontrado. Verifique o número digitado.");
          setCarregandoCep(false);
          return;
        }

        setEndereco((prev) => ({
          ...prev,
          cep: cepDigitado,
          rua: data.logradouro || "",
          bairro: data.bairro || "",
          cidade: data.localidade || "",
          estado: data.uf || "",
        }));

        await calcularFretePorDistancia(cepLimpo);
      } catch {
        setErroCep("Erro ao buscar o CEP. Tente novamente.");
      } finally {
        setCarregandoCep(false);
      }
    }
  };

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valorFormatado = mascararCEP(e.target.value);
    buscarCep(valorFormatado);
  };

  const handleTipoEntregaChange = (tipo: "retirada" | "entrega") => {
    setTipoEntrega(tipo);
    setErrosCampos({});
    if (tipo === "retirada") {
      setValorFrete(0);
    } else {
      const cepLimpo = endereco.cep.replace(/\D/g, "");
      if (cepLimpo.length === 8) {
        calcularFretePorDistancia(cepLimpo);
      } else {
        setValorFrete(0);
      }
    }
  };

  const handleIrParaPagamento = async () => {
    const novosErros: { cep?: string; numero?: string } = {};

    if (tipoEntrega === "entrega") {
      if (!endereco.cep.trim() || endereco.cep.length < 9) {
        novosErros.cep = "Digite um CEP válido no formato 00000-000";
      } else if (!endereco.rua) {
        novosErros.cep = "Aguarde o carregamento do endereço ou tente um CEP válido";
      }

      if (!endereco.numero.trim()) {
        novosErros.numero = "Informe o número da residência";
      }
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosCampos(novosErros);
      secaoFormularioRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    try {
      setProcessandoPagamento(true);

      const emailUsuario = clienteLogado?.email || "";
      const nomeUsuario = clienteLogado?.nome || clienteLogado?.name || "Cliente";
      const telefoneUsuario = clienteLogado?.telefone || "";

      const orderId = `PEDIDO_${Date.now()}`;

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          totalAmount: totalFinal,
          items: itens.map((item: ItemCarrinho) => ({
            produtoId: item.produtoId || item.id || item.slug,
            nome: item.nome,
            quantidade: item.quantidade,
            preco: item.preco,
            tamanho: item.tamanho,
            cor: item.cor || null,
          })),
          customer: {
            nome: nomeUsuario,
            email: emailUsuario,
            telefone: telefoneUsuario,
          },
          entrega: {
            tipo: tipoEntrega,
            valorFrete,
            endereco: tipoEntrega === "entrega" ? {
              cep: endereco.cep,
              rua: endereco.rua,
              numero: endereco.numero,
              bairro: endereco.bairro,
              cidade: endereco.cidade,
              estado: endereco.estado,
              complemento: endereco.complemento,
            } : null,
          },
        }),
      });

      const data = await response.json();

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        alert(data.error || "Ocorreu um erro ao gerar o pagamento na InfinitePay. Tente novamente.");
      }
    } catch (error) {
      console.error("Erro ao iniciar pagamento:", error);
      alert("Falha na conexão ao gerar o pagamento. Tente novamente.");
    } finally {
      setProcessandoPagamento(false);
    }
  };

  // Importante: só mostramos "carrinho vazio" depois que o contexto terminou
  // de carregar os dados. Isso elimina o flash de carrinho vazio ao entrar
  // rapidamente nesta página após o "Comprar agora".
  if (carregandoCarrinho) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center font-sans text-tinta">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-lilas-forte" />
        <h2 className="mt-4 font-display text-lg font-bold text-tinta">
          Carregando seu pedido...
        </h2>
        <p className="mt-2 text-sm text-tinta-suave">
          Estamos preparando os produtos para você.
        </p>
      </div>
    );
  }

  if (!itens || itens.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center font-sans text-tinta">
        <span className="text-5xl">🧸</span>
        <h2 className="mt-4 font-display text-2xl font-bold text-tinta">Seu carrinho está vazio</h2>
        <p className="mt-2 text-sm text-tinta-suave">Adicione produtos antes de confirmar o pedido.</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-lilas-forte px-6 py-3 font-display text-sm font-bold uppercase text-white shadow-lg shadow-violet-600/20 hover:bg-lilas-forte transition-all"
        >
          Ir para a Loja
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 font-sans text-tinta">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-tinta-suave hover:text-lilas-forte transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Continuar Comprando
      </Link>

      <h1 className="font-display text-2xl font-bold text-tinta mb-6 tracking-tight">Confirmação do Pedido</h1>

      <div className="space-y-6" ref={secaoFormularioRef}>
        {Object.keys(errosCampos).length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-rosa-forte shadow-sm">
            <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500" />
            <span>Atenção: Corrija os campos destacados em vermelho para prosseguir.</span>
          </div>
        )}

        {/* 1. RESUMO DOS PRODUTOS */}
        <section className="rounded-2xl border border-linha bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-tinta mb-4 border-b border-linha pb-2">
            1. Produtos Escolhidos ({itens.length})
          </h2>

          <ul className="divide-y divide-linha">
            {itens.map((item: ItemCarrinho, index: number) => {
              const temDesconto = item.precoOriginal && item.precoOriginal > item.preco;

              return (
                <li key={`${item.id || item.slug || index}-${item.tamanho}-${item.cor || "sem-cor"}`} className="flex gap-4 py-3">
                  <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-xl bg-[#f3eef8] border border-linha">
                    <Image
                      src={item.imagemUrl || item.imagem || "/placeholder.png"}
                      alt={item.nome}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 justify-between items-center">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-tinta">{item.nome}</h3>
                      <p className="text-xs text-tinta-suave">
                        Tamanho: <span className="font-bold text-lilas-forte">{item.tamanho}</span>
                        {item.cor ? <> | Cor: <span className="font-bold text-rosa-forte">{item.cor}</span></> : ""}
                        {" "}| Qtd: {item.quantidade}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-sm font-bold text-tinta">
                        {formatador.format(item.preco * item.quantidade)}
                      </p>
                      {temDesconto && (
                        <p className="text-[10px] font-medium text-tinta-suave line-through">
                          {formatador.format(item.precoOriginal! * item.quantidade)}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 2. FORMA DE RECEBIMENTO */}
        <section className="rounded-2xl border border-linha bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-tinta mb-4 border-b border-linha pb-2">
            2. Como deseja receber o pedido?
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleTipoEntregaChange("retirada")}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
                tipoEntrega === "retirada"
                  ? "border-lilas-forte bg-[#ede5f8]/70 text-tinta shadow-sm"
                  : "border-linha bg-[#faf7fc]/50 text-tinta hover:border-linha"
              }`}
            >
              <Store className="h-6 w-6 text-lilas-forte" />
              <div>
                <p className="font-bold text-sm text-tinta">Retirar na Loja</p>
                <p className="text-xs text-tinta-suave">Grátis • Pronto em até 2 horas</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTipoEntregaChange("entrega")}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
                tipoEntrega === "entrega"
                  ? "border-lilas-forte bg-[#ede5f8]/70 text-tinta shadow-sm"
                  : "border-linha bg-[#faf7fc]/50 text-tinta hover:border-linha"
              }`}
            >
              <Truck className="h-6 w-6 text-lilas-forte" />
              <div>
                <p className="font-bold text-sm text-tinta">Receber em Casa</p>
                <p className="text-xs text-tinta-suave">Calculado por distância</p>
              </div>
            </button>
          </div>

          {tipoEntrega === "entrega" && (
            <div className="mt-5 pt-4 border-t border-linha space-y-4">
              <h3 className="flex items-center gap-2 font-bold text-sm text-tinta">
                <MapPin className="h-4 w-4 text-lilas-forte" /> Endereço de Entrega
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <label className="block text-xs font-bold text-tinta mb-1">
                    CEP <span className="text-lilas-forte">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="00000-000"
                    maxLength={9}
                    value={endereco.cep}
                    onChange={handleCepChange}
                    className={`w-full rounded-xl border bg-white p-2.5 text-sm text-tinta placeholder-slate-400 transition-colors outline-none ${
                      errosCampos.cep
                        ? "border-2 border-red-500 bg-red-50 focus:ring-1 focus:ring-rosa"
                        : "border-linha focus:border-lilas-forte"
                    }`}
                  />
                  {carregandoCep && (
                    <Loader2 className="absolute right-3 top-8 h-4 w-4 animate-spin text-lilas-forte" />
                  )}
                  {errosCampos.cep && (
                    <p className="mt-1 text-[11px] font-bold text-rosa-forte flex items-center gap-1">
                      <AlertCircle className="h-3 w-3 inline" /> {errosCampos.cep}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-tinta mb-1">
                    Número <span className="text-lilas-forte">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 123"
                    value={endereco.numero}
                    onChange={(e) => {
                      setEndereco({ ...endereco, numero: e.target.value });
                      if (errosCampos.numero) {
                        setErrosCampos((prev) => ({ ...prev, numero: undefined }));
                      }
                    }}
                    className={`w-full rounded-xl border bg-white p-2.5 text-sm text-tinta placeholder-slate-400 transition-colors outline-none ${
                      errosCampos.numero
                        ? "border-2 border-red-500 bg-red-50 focus:ring-1 focus:ring-rosa"
                        : "border-linha focus:border-lilas-forte"
                    }`}
                  />
                  {errosCampos.numero && (
                    <p className="mt-1 text-[11px] font-bold text-rosa-forte flex items-center gap-1">
                      <AlertCircle className="h-3 w-3 inline" /> {errosCampos.numero}
                    </p>
                  )}
                </div>
              </div>

              {erroCep && (
                <p className="text-xs text-rosa-forte font-medium">{erroCep}</p>
              )}

              {endereco.rua && (
                <div className="rounded-xl bg-[#ede5f8] p-3 border border-lilas/40 text-xs space-y-1 text-tinta">
                  <p><strong className="text-tinta">Rua:</strong> {endereco.rua}</p>
                  <p><strong className="text-tinta">Bairro:</strong> {endereco.bairro}</p>
                  <p><strong className="text-tinta">Cidade/UF:</strong> {endereco.cidade} - {endereco.estado}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-tinta mb-1">
                  Complemento / Ponto de Referência (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Apto 102, Bloco B"
                  value={endereco.complemento}
                  onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })}
                  className="w-full rounded-xl border border-linha bg-white p-2.5 text-sm text-tinta placeholder-slate-400 focus:border-lilas-forte outline-none transition-colors"
                />
              </div>
            </div>
          )}
        </section>

        {/* 3. RESUMO DO PAGAMENTO E BOTÃO */}
        <div className="rounded-2xl border border-linha bg-white p-5 space-y-3 shadow-sm">
          <h2 className="font-display text-lg font-bold text-tinta border-b border-linha pb-2">
            3. Resumo do Pagamento
          </h2>

          <div className="space-y-2 text-sm text-tinta-suave">
            <div className="flex justify-between items-center">
              <span>Subtotal dos produtos:</span>
              <span className="text-tinta font-medium">{formatador.format(subtotalOriginal)}</span>
            </div>

            {totalDesconto > 0 && (
              <div className="flex justify-between items-center font-bold text-emerald-600">
                <span className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" /> Desconto nos produtos:
                </span>
                <span>- {formatador.format(totalDesconto)}</span>
              </div>
            )}

            <div className="flex justify-between items-center">
              <span>Frete / Retirada:</span>
              <div className="flex items-center gap-2">
                {calculandoFrete ? (
                  <span className="flex items-center gap-1 text-xs text-lilas-forte font-semibold">
                    <Loader2 className="h-3 w-3 animate-spin" /> Calculando...
                  </span>
                ) : (
                  <span className="text-tinta font-medium">
                    {valorFrete === 0 ? "Grátis" : formatador.format(valorFrete)}
                  </span>
                )}
              </div>
            </div>

            <div className="border-t border-linha my-2" />

            <div className="flex justify-between font-display text-lg font-bold text-tinta pt-1">
              <span>Total Final:</span>
              <span className="text-lilas-forte">{formatador.format(totalFinal)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleIrParaPagamento}
            disabled={calculandoFrete || processandoPagamento}
            className="w-full mt-4 flex items-center justify-center gap-2 rounded-xl bg-lilas-forte py-3.5 font-display text-sm font-bold uppercase text-white shadow-lg shadow-violet-600/25 transition-all hover:bg-lilas-forte hover:shadow-violet-600/40 hover:scale-[1.01] active:scale-95 disabled:opacity-50"
          >
            {processandoPagamento ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Gerando Pagamento...
              </>
            ) : (
              <>
                Ir para o Pagamento <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
