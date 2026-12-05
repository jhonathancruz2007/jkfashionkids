"use client";

import { useState, useEffect, useMemo, MouseEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useFavoritos } from "@/lib/favoritos-context";
import { useCarrinho } from "@/lib/carrinho-context";
import {
  Heart,
  ShoppingBag,
  ArrowLeft,
  Loader2,
  Truck,
  ShieldCheck,
  Check,
  CreditCard,
  X,
  Bell,
  Tag,
  AlertCircle,
  Palette,
  MessageCircle,
  RotateCcw,
  PackageCheck,
} from "lucide-react";
import SemFoto from "@/components/SemFoto";
import { tocarSomSacola } from "@/lib/sons";
import { formatarNomeProduto, imagemValida } from "@/lib/apresentacao";

const ORDEM_TAMANHOS = [
  "RN", "PP", "P", "M", "G", "GG", "XG", "XGG", "EG", "EGG", "EXG",
  "0", "1", "2", "3", "4", "6", "8", "10", "12", "14", "16",
];

function ordenarTamanhos(lista: string[]): string[] {
  if (!Array.isArray(lista)) return ["P", "M", "G", "GG"];

  return [...lista].sort((a, b) => {
    const indexA = ORDEM_TAMANHOS.indexOf(String(a).toUpperCase());
    const indexB = ORDEM_TAMANHOS.indexOf(String(b).toUpperCase());

    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;

    return String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
}

/**
 * Procura a imagem específica de uma cor dentro de `coresDetalhes`.
 * Aceita os formatos:
 *   { "Azul": "https://..." }
 *   { "Azul": { imagemUrl: "https://..." } }
 *
 * A comparação também ignora acentos, espaços laterais e maiúsculas/minúsculas.
 */
function obterImagemDaCor(detalhes: any, cor: string): string {
  if (
    !detalhes ||
    typeof detalhes !== "object" ||
    Array.isArray(detalhes) ||
    !cor
  ) {
    return "";
  }

  const normalizarTexto = (valor: string) =>
    String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const extrairImagem = (valor: any): string => {
    if (typeof valor === "string" && valor.trim()) {
      return valor.trim();
    }

    if (
      valor &&
      typeof valor === "object" &&
      typeof valor.imagemUrl === "string" &&
      valor.imagemUrl.trim()
    ) {
      return valor.imagemUrl.trim();
    }

    return "";
  };

  // Primeiro tenta a chave exatamente como veio.
  const valorDireto = extrairImagem(detalhes[cor]);
  if (valorDireto) return valorDireto;

  // Depois tenta ignorando acentos, espaços e caixa.
  const chaveEncontrada = Object.keys(detalhes).find(
    (chave) => normalizarTexto(chave) === normalizarTexto(cor)
  );

  if (!chaveEncontrada) return "";

  return extrairImagem(detalhes[chaveEncontrada]);
}

export default function ProdutoDetalhePage() {
  const { isFavorito, toggleFavorito } = useFavoritos();
  const { carrinho = [], recarregarCarrinho } = useCarrinho() as any;

  const params = useParams();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;

  const [produto, setProduto] = useState<any>(null);
  const [tamanhoSelecionado, setTamanhoSelecionado] = useState<string>("");
  const [corSelecionada, setCorSelecionada] = useState<string>("");
  const [imagemIndex, setImagemIndex] = useState<number>(0);
  const [imagemDaCor, setImagemDaCor] = useState<string>("");
  const [carregando, setCarregando] = useState(true);
  const [adicionando, setAdicionando] = useState(false);
  const [sucessoAdicao, setSucessoAdicao] = useState(false);

  const [toast, setToast] = useState<{
    visivel: boolean;
    mensagem: string;
  }>({
    visivel: false,
    mensagem: "",
  });

  const mostrarToast = (mensagem: string) => {
    setToast({ visivel: true, mensagem });
    setTimeout(() => {
      setToast({ visivel: false, mensagem: "" });
    }, 4000);
  };

  const [modalAviseMe, setModalAviseMe] = useState(false);
  const [emailAviseMe, setEmailAviseMe] = useState("");
  const [telefoneAviseMe, setTelefoneAviseMe] = useState("");
  const [enviandoAviseMe, setEnviandoAviseMe] = useState(false);
  const [sucessoAviseMe, setSucessoAviseMe] = useState(false);

  const [zoomPos, setZoomPos] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const [isHovered, setIsHovered] = useState(false);
  const idProd = String(produto?.id || produto?._id || id || "");
  const favoritado = isFavorito(idProd);

  const listaTamanhos = useMemo(() => {
    const base =
      Array.isArray(produto?.tamanhos) && produto.tamanhos.length > 0
        ? produto.tamanhos
        : Array.isArray(produto?.tamanhosDisponiveis) &&
          produto.tamanhosDisponiveis.length > 0
        ? produto.tamanhosDisponiveis
        : [];

    return ordenarTamanhos(base);
  }, [produto]);

  const listaCores = useMemo(() => {
    if (!produto) return [];

    const base =
      Array.isArray(produto?.cores) && produto.cores.length > 0
        ? produto.cores
        : Array.isArray(produto?.coresDisponiveis) &&
          produto.coresDisponiveis.length > 0
        ? produto.coresDisponiveis
        : Array.isArray(produto?.variantesCores) &&
          produto.variantesCores.length > 0
        ? produto.variantesCores
        : [];

    return base
      .map((c: any) => {
        if (typeof c === "string") {
          return { nome: c, hex: null };
        }

        return {
          nome: c.nome || c.cor || c.label,
          hex: c.hex || c.codigo || c.color || null,
        };
      })
      .filter((c: any) => Boolean(c.nome));
  }, [produto]);

  const estoqueTamanhosObj = useMemo(() => {
    if (!produto) return {};

    let bruto =
      produto.estoquePorTamanho ??
      produto.tamanhosEstoque ??
      produto.estoqueTamanhos;

    if (typeof bruto === "string") {
      try {
        bruto = JSON.parse(bruto);
      } catch {
        return {};
      }
    }

    if (Array.isArray(bruto)) {
      const obj: Record<string, number> = {};

      bruto.forEach((item) => {
        if (item && typeof item === "object") {
          const tam =
            item.tamanho || item.tam || item.name || item.label;
          const qtd =
            item.quantidade ??
            item.qtd ??
            item.estoque ??
            item.stock ??
            item.qnt ??
            0;

          if (tam) {
            obj[String(tam).trim().toUpperCase()] = Number(qtd) || 0;
          }
        }
      });

      return obj;
    }

    if (bruto && typeof bruto === "object") {
      const obj: Record<string, number> = {};

      Object.entries(bruto).forEach(([k, v]) => {
        if (!k) return;

        if (v && typeof v === "object") {
          const subQtd =
            (v as any).quantidade ??
            (v as any).qtd ??
            (v as any).estoque ??
            0;

          obj[String(k).trim().toUpperCase()] = Number(subQtd) || 0;
        } else {
          obj[String(k).trim().toUpperCase()] = Number(v) || 0;
        }
      });

      return obj;
    }

    return {};
  }, [produto]);

  const estoquePorCoresObj = useMemo(() => {
    if (!produto) return {};

    let bruto = produto.estoquePorCor ?? produto.coresEstoque;

    if (typeof bruto === "string") {
      try {
        bruto = JSON.parse(bruto);
      } catch {
        return {};
      }
    }

    if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) {
      return {};
    }

    const obj: Record<string, Record<string, number> | number> = {};

    Object.entries(bruto).forEach(([cor, valor]) => {
      const chaveCor = String(cor).trim();
      if (!chaveCor) return;

      if (valor && typeof valor === "object" && !Array.isArray(valor)) {
        const linha: Record<string, number> = {};

        Object.entries(valor as Record<string, any>).forEach(([tam, qtd]) => {
          linha[String(tam).trim().toUpperCase()] = Number(qtd) || 0;
        });

        obj[chaveCor] = linha;
      } else {
        obj[chaveCor] = Number(valor) || 0;
      }
    });

    return obj;
  }, [produto]);

  const encontrarEstoqueDaCor = (cor: string) => {
    if (!cor) return null;

    const normalizarCor = (valor: string) =>
      String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();

    const chave = Object.keys(estoquePorCoresObj).find(
      (item) => normalizarCor(item) === normalizarCor(cor)
    );

    if (!chave) return null;
    return estoquePorCoresObj[chave];
  };

  const getEstoqueDisponivel = (tam: string) => {
    const estoqueGeral = Math.max(
      0,
      Number(
        produto?.estoque ??
          produto?.quantidade ??
          produto?.qtd ??
          0
      ) || 0
    );

    const semTamanho = listaTamanhos.length === 0;

    // Produto sem tamanhos: usa o estoque geral ou, quando houver cor
    // selecionada e estoquePorCor, usa o estoque daquela cor.
    if (semTamanho) {
      if (corSelecionada) {
        const estoqueCor = encontrarEstoqueDaCor(corSelecionada);

        if (typeof estoqueCor === "number") {
          return Math.max(0, estoqueCor);
        }

        if (estoqueCor && typeof estoqueCor === "object") {
          return Math.max(
            0,
            Object.values(estoqueCor).reduce(
              (total, quantidade) => total + (Number(quantidade) || 0),
              0
            )
          );
        }
      }

      return estoqueGeral;
    }

    const tamClean = String(tam || "").trim().toUpperCase();

    // Quando o produto possui cor selecionada e o estoque por cor está
    // disponível, respeita a combinação COR × TAMANHO.
    if (corSelecionada) {
      const estoqueCor = encontrarEstoqueDaCor(corSelecionada);

      if (typeof estoqueCor === "number") {
        return estoqueCor;
      }

      if (estoqueCor && typeof estoqueCor === "object" && tamClean) {
        const quantidade = (estoqueCor as Record<string, number>)[tamClean];

        if (quantidade !== undefined) {
          return Math.max(0, Number(quantidade) || 0);
        }

        return 0;
      }
    }

    if (!tamClean) return estoqueGeral;

    const chaves = Object.keys(estoqueTamanhosObj);

    if (chaves.length > 0) {
      if (tamClean in estoqueTamanhosObj) {
        return Math.max(0, Number(estoqueTamanhosObj[tamClean]) || 0);
      }

      return 0;
    }

    return estoqueGeral;
  };

  const qtdNoCarrinho = useMemo(() => {
    if (!Array.isArray(carrinho) || !idProd) {
      return 0;
    }

    const produtoSemTamanho = listaTamanhos.length === 0;

    const item = carrinho.find((i: any) => {
      const itemProdId = String(
        i.produtoId || i.produto?.id || i.produto?._id || i.id || ""
      );
      const itemTam = String(i.tamanho || "").trim().toUpperCase();
      const itemCor = String(i.cor || "").trim().toUpperCase();
      const corAtual = String(corSelecionada || "")
        .trim()
        .toUpperCase();

      const mesmoTam = produtoSemTamanho
        ? true
        : itemTam === String(tamanhoSelecionado).trim().toUpperCase();

      const mesmaCor = !corAtual || itemCor === corAtual;

      return itemProdId === idProd && mesmoTam && mesmaCor;
    });

    return Number(item?.quantidade || item?.qtd || 0);
  }, [carrinho, idProd, tamanhoSelecionado, corSelecionada, listaTamanhos]);

  const estoqueMaxAtual = getEstoqueDisponivel(tamanhoSelecionado);
  const tamanhoAtualEsgotado =
    estoqueMaxAtual <= 0 || qtdNoCarrinho >= estoqueMaxAtual;

  const produtoSemTamanhos = listaTamanhos.length === 0;
  const estoquesPorTamanho = Object.values(estoqueTamanhosObj);
  const produtoEsgotado =
    Boolean(produto) &&
    (estoquesPorTamanho.length > 0
      ? estoquesPorTamanho.every((q) => Number(q) <= 0)
      : Number(produto?.estoque ?? 0) <= 0);
  const produtoSemCores = listaCores.length === 0;
  const produtoSemVariacoes = produtoSemTamanhos && produtoSemCores;

  const isTamanhoEsgotado = (tam: string) => {
    const max = getEstoqueDisponivel(tam);

    if (max <= 0) return true;

    if (
      String(tam).trim().toUpperCase() ===
      String(tamanhoSelecionado).trim().toUpperCase()
    ) {
      return qtdNoCarrinho >= max;
    }

    return false;
  };

  const fotosGaleria = useMemo(() => {
    if (!produto) return [];

    const imagens = [
      produto.imagemUrl,
      produto.imagem,
      ...(Array.isArray(produto.imagens) ? produto.imagens : []),
      ...(Array.isArray(produto.fotos) ? produto.fotos : []),
      ...(Array.isArray(produto.galeria) ? produto.galeria : []),
    ].filter(imagemValida);

    return Array.from(new Set(imagens));
  }, [produto]);

  useEffect(() => {
    if (!id) return;

    let ativo = true;

    async function carregarDados() {
      try {
        setCarregando(true);
        setImagemDaCor("");

        let produtoEncontrado: any = null;

        const resProduto = await fetch(`/api/produtos/${id}`).catch(() => null);

        if (resProduto && resProduto.ok) {
          const data = await resProduto.json();
          produtoEncontrado = data.produto || data;
        } else {
          const resTodos = await fetch("/api/produtos");

          if (resTodos.ok) {
            const dataTodos = await resTodos.json();
            const lista = Array.isArray(dataTodos)
              ? dataTodos
              : dataTodos.produtos || [];

            produtoEncontrado =
              lista.find(
                (p: any) => String(p.id || p._id) === String(id)
              ) || null;
          }
        }

        if (
          !ativo ||
          !produtoEncontrado ||
          !(produtoEncontrado.id || produtoEncontrado._id)
        ) {
          if (ativo) setProduto(null);
          return;
        }

        setProduto(produtoEncontrado);
        setImagemIndex(0);

        // Estoque ao vivo do Tiny: carrega em segundo plano e substitui o
        // estoque do banco quando chegar. Se falhar, mantém o do banco.
        const idCarregado = String(produtoEncontrado.id || produtoEncontrado._id);
        fetch(`/api/produtos/${idCarregado}/estoque`)
          .then((r) => (r.ok ? r.json() : null))
          .then((vivo) => {
            if (!ativo || !vivo?.aoVivo) return;
            setProduto((atual: any) =>
              atual && String(atual.id || atual._id) === idCarregado
                ? {
                    ...atual,
                    estoque: vivo.estoque,
                    // Produto sem variações no Tiny não traz os mapas
                    estoquePorTamanho: vivo.estoquePorTamanho ?? atual.estoquePorTamanho,
                    estoquePorCor: vivo.estoquePorCor ?? atual.estoquePorCor,
                  }
                : atual
            );
          })
          .catch(() => undefined);

        const tamanhosProduto = ordenarTamanhos(
          Array.isArray(produtoEncontrado.tamanhos) &&
            produtoEncontrado.tamanhos.length > 0
            ? produtoEncontrado.tamanhos
            : Array.isArray(produtoEncontrado.tamanhosDisponiveis)
            ? produtoEncontrado.tamanhosDisponiveis
            : []
        );

        setTamanhoSelecionado(tamanhosProduto[0] || "");

        // Nenhuma cor fica selecionada automaticamente ao abrir o produto.
        // O cliente escolhe a cor somente quando o produto possui cores.
        setCorSelecionada("");
        setImagemDaCor("");
      } catch (e) {
        console.error("Erro ao carregar produto:", e);

        if (ativo) {
          setProduto(null);
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarDados();

    return () => {
      ativo = false;
    };
  }, [id]);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } =
      e.currentTarget.getBoundingClientRect();

    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;

    setZoomPos({ x, y });
  };

  const handleToggleFavorito = (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (!produto || !idProd) return;

    toggleFavorito({
      ...produto,
      id: idProd,
      produtoId: idProd,
    });
  };

  const handleSelecionarCor = (novaCor: string) => {
    setCorSelecionada(novaCor);
    setImagemIndex(0);

    const imagem = obterImagemDaCor(
      produto?.coresDetalhes,
      novaCor
    );

    setImagemDaCor(imagem);
  };

  const handleAdicionarCarrinho = async (atualizarCarrinho = true): Promise<boolean> => {
    if (!produto) return false;

    if (listaCores.length > 0 && !corSelecionada) {
      mostrarToast(
        "Por favor, selecione uma cor/modelo antes de adicionar ao carrinho."
      );
      return false;
    }

    if (qtdNoCarrinho >= estoqueMaxAtual) {
      mostrarToast(
        `Limite de estoque atingido! Restam apenas ${estoqueMaxAtual} unidade(s) no estoque.`
      );
      return false;
    }

    setAdicionando(true);

    try {
      const res = await fetch("/api/cliente/carrinho", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          produtoId: idProd,
          tamanho: tamanhoSelecionado || "Único",
          cor: corSelecionada || null,
          quantidade: 1,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/login";
        return false;
      }

      const responseData = await res.json().catch(() => ({}));

      if (!res.ok) {
        mostrarToast(
          responseData.message ||
            "Não há mais unidades disponíveis em estoque."
        );

        if (typeof recarregarCarrinho === "function") {
          await recarregarCarrinho();
        }

        return false;
      }

      setSucessoAdicao(true);
      tocarSomSacola();

      // Para "Adicionar ao carrinho", mantemos a atualização do contexto.
      // No "Comprar agora", o redirecionamento acontece imediatamente após
      // a confirmação da API, evitando uma espera desnecessária nesta página.
      if (atualizarCarrinho && typeof recarregarCarrinho === "function") {
        await recarregarCarrinho();
      }

      setTimeout(() => setSucessoAdicao(false), 2000);
      return true;
    } catch (e: any) {
      mostrarToast("Erro ao adicionar ao carrinho. Tente novamente.");
      return false;
    } finally {
      setAdicionando(false);
    }
  };

  const handleComprarAgora = async () => {
    // Não espera a recarga do contexto do carrinho aqui.
    // O POST já confirmou que o item foi salvo no servidor, então podemos
    // seguir imediatamente para a etapa de confirmação.
    const adicionado = await handleAdicionarCarrinho(false);

    if (adicionado) {
      window.location.href = "/checkout/confirmacao";
    }
  };

  const handleCadastrarAviseMe = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();
    setEnviandoAviseMe(true);

    try {
      await fetch("/api/cliente/avise-me", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          produtoId: idProd,
          tamanho: tamanhoSelecionado,
          cor: corSelecionada,
          email: emailAviseMe,
          telefone: telefoneAviseMe,
        }),
      }).catch(() => null);

      setSucessoAviseMe(true);

      setTimeout(() => {
        setSucessoAviseMe(false);
        setModalAviseMe(false);
      }, 2000);
    } finally {
      setEnviandoAviseMe(false);
    }
  };

  if (carregando) {
    return (
      <div className="flex h-[70vh] items-center justify-center bg-[#faf7fc]">
        <Loader2 className="h-8 w-8 animate-spin text-tinta" />
      </div>
    );
  }

  if (!produto) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4 bg-[#faf7fc] text-tinta">
        <h1 className="text-xl font-bold text-tinta">
          Produto não encontrado
        </h1>

        <Link
          href="/catalogo"
          className="inline-flex items-center gap-2 rounded-2xl bg-tinta px-6 py-3 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao Catálogo
        </Link>
      </div>
    );
  }

  const precoOriginal = Number(produto.preco ?? 0);
  const precoPromocional = Number(produto.precoPromocional ?? 0);

  // 0 ou valor inválido em precoPromocional significa "sem promoção".
  // A promoção só é aplicada quando o preço promocional é positivo e
  // realmente menor que o preço normal.
  const temPromocao =
    Number.isFinite(precoPromocional) &&
    precoPromocional > 0 &&
    Number.isFinite(precoOriginal) &&
    precoOriginal > 0 &&
    precoPromocional < precoOriginal;

  const precoAtual = temPromocao ? precoPromocional : precoOriginal;

  const porcentagemDesconto = temPromocao
    ? Math.round(
        ((precoOriginal - precoPromocional) / precoOriginal) * 100
      )
    : 0;

  const valorParcela = (precoAtual / 6).toLocaleString(
    "pt-BR",
    {
      style: "currency",
      currency: "BRL",
    }
  );

  // A foto específica da cor SEMPRE tem prioridade sobre a galeria comum.
  const imagemAtual =
    imagemDaCor ||
    fotosGaleria[imagemIndex] ||
    fotosGaleria[0] ||
    "";

  return (
    <div className="min-h-screen bg-white py-6 md:py-10 font-sans text-tinta relative pb-28 md:pb-10">
      {toast.visivel && (
        <div className="fixed top-6 left-1/2 z-50 -translate-x-1/2 transform animate-bounce">
          <div className="flex items-center gap-2.5 rounded-2xl bg-amber-500 px-5 py-3 text-xs font-bold text-white shadow-2xl backdrop-blur-md">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span>{toast.mensagem}</span>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4">
        <Link
          href="/catalogo"
          className="inline-flex items-center gap-2 text-sm font-semibold text-tinta-suave hover:text-rosa-forte mb-5 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao Catálogo
        </Link>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* GALERIA */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            {fotosGaleria.length > 1 && (
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-y-auto max-h-[500px] w-full sm:w-24 flex-shrink-0 scrollbar-none">
                {fotosGaleria.map((img: string, idx: number) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      // Ao selecionar manualmente uma imagem da galeria,
                      // deixamos de forçar a imagem específica da cor.
                      setImagemDaCor("");
                      setImagemIndex(idx);
                    }}
                    className={`relative h-20 w-20 sm:w-full aspect-square flex-shrink-0 overflow-hidden rounded-2xl border-2 transition-all duration-300 ${
                      !imagemDaCor && imagemIndex === idx
                        ? "border-tinta shadow-sm scale-105"
                        : "border-linha bg-white opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Thumb ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="relative flex-1 rounded-[28px] bg-[#faf7fc] p-2 overflow-hidden group w-full">
              <button
                type="button"
                onClick={handleToggleFavorito}
                aria-label={
                  favoritado
                    ? "Remover dos favoritos"
                    : "Adicionar aos favoritos"
                }
                className={`absolute top-6 right-6 z-30 flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md shadow-sm transition-all hover:scale-110 active:scale-95 ${
                  favoritado
                    ? "border-red-200 bg-red-50 text-red-600"
                    : "border-linha bg-white/90 text-tinta-suave hover:text-tinta"
                }`}
              >
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    favoritado ? "fill-red-600 text-red-600" : ""
                  }`}
                />
              </button>

              {porcentagemDesconto > 0 && (
                <span className="absolute top-6 left-6 z-20 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1.5 font-display text-xs font-black uppercase text-white shadow-md">
                  <Tag className="h-3.5 w-3.5" /> -
                  {porcentagemDesconto}% OFF
                </span>
              )}

              <div
                className="aspect-[4/5] w-full overflow-hidden rounded-[22px] bg-white relative cursor-crosshair flex items-center justify-center"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onMouseMove={handleMouseMove}
              >
                {imagemAtual ? (
                  <img
                    key={imagemAtual}
                    src={imagemAtual}
                    alt={formatarNomeProduto(produto.nome)}
                    style={{
                      transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                    }}
                    className={`w-full h-full object-cover transition-all duration-700 ease-out ${
                      isHovered ? "scale-150" : "scale-100"
                    } ${produtoEsgotado ? "grayscale opacity-60" : ""}`}
                  />
                ) : (
                  <SemFoto />
                )}

                {produtoEsgotado && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/20">
                    <span
                      role="img"
                      aria-label="Produto esgotado"
                      className="-rotate-[10deg] rounded-3xl border-4 border-rosa-forte bg-white/95 px-7 py-3 text-center shadow-[0_16px_40px_-12px_rgba(216,27,96,0.6)]"
                    >
                      <span className="block font-display text-4xl font-bold uppercase tracking-[0.14em] text-rosa-forte md:text-5xl">
                        Esgotado
                      </span>
                      <span className="block text-sm font-semibold text-tinta-suave">volta em breve</span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* DETALHES DO PRODUTO */}
          <div className="md:sticky md:top-32 rounded-[28px] border border-linha bg-white p-5 md:p-8 space-y-6">
            <div>
              {produto.categoria && (
                <span className="text-[11px] font-extrabold uppercase text-tinta-suave block mb-1">
                  {typeof produto.categoria === "object"
                    ? produto.categoria.nome
                    : produto.categoria}
                </span>
              )}

              <h1 className="text-2xl md:text-[2rem] font-bold leading-tight text-tinta">
                {formatarNomeProduto(produto.nome)}
              </h1>

              {produtoEsgotado && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-rosa-forte/30 bg-[#fdf0f6] px-4 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rosa-forte text-white">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div className="text-sm">
                    <p className="font-extrabold uppercase tracking-wide text-rosa-forte">Esgotado</p>
                    <p className="text-tinta-suave">Todas as opções acabaram. Clique em <strong>Avisar-me quando chegar</strong> e mandamos um e-mail assim que voltar.</p>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-baseline gap-3 border-b border-linha pb-5">
                <span className={`text-3xl font-extrabold ${produtoEsgotado ? "text-tinta-suave/60 line-through decoration-2" : temPromocao ? "text-rosa-forte" : "text-tinta"}`}>
                  {precoAtual.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>

                {temPromocao && (
                    <span className="text-sm text-tinta-suave line-through font-semibold">
                      De {precoOriginal.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </span>
                  )}

                <div className={`w-full text-xs text-tinta-suave font-medium items-center gap-1.5 pt-1 ${produtoEsgotado ? "hidden" : "flex"}`}>
                  <CreditCard className="h-4 w-4 text-tinta-suave" />
                  <span>
                    ou até <strong>6x de {valorParcela}</strong> sem juros
                  </span>
                </div>
              </div>
            </div>

            {/* SELEÇÃO DE CORES */}
            {listaCores.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-tinta flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-tinta-suave" />
                    Selecione a Cor/Modelo:
                    {corSelecionada && (
                      <span className="font-normal text-tinta-suave">
                        ({corSelecionada})
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex gap-2.5 flex-wrap">
                  {listaCores.map((item: any, idx: number) => {
                    const selecionado =
                      corSelecionada === item.nome;

                    const possuiFoto = Boolean(
                      obterImagemDaCor(
                        produto.coresDetalhes,
                        item.nome
                      )
                    );

                    return (
                      <button
                        key={`${item.nome}-${idx}`}
                        type="button"
                        onClick={() => handleSelecionarCor(item.nome)}
                        className={`h-11 px-4 rounded-full text-sm font-bold capitalize border-[1.5px] transition-all flex items-center gap-2 ${
                          selecionado
                            ? "border-lilas-forte bg-lilas-forte text-white shadow-sm"
                            : "border-linha bg-white text-tinta hover:border-lilas"
                        }`}
                        title={
                          possuiFoto
                            ? `Ver foto da cor/modelo ${item.nome}`
                            : `Selecionar ${item.nome}`
                        }
                      >
                        {item.hex && (
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10 flex-shrink-0"
                            style={{ backgroundColor: item.hex }}
                          />
                        )}

                        <span>{String(item.nome).toLowerCase()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SELEÇÃO DE TAMANHOS */}
            {!produtoSemTamanhos && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-tinta">
                    Selecione o Tamanho:
                  </span>
                </div>

                <div className="flex gap-2.5 flex-wrap">
                  {listaTamanhos.map((tam: string) => {
                    const esgotado = isTamanhoEsgotado(tam);
                    const selecionado = tamanhoSelecionado === tam;

                    return (
                      <button
                        key={tam}
                        type="button"
                        onClick={() => setTamanhoSelecionado(tam)}
                        className={`h-12 min-w-[52px] px-4 rounded-full text-sm font-bold uppercase border-[1.5px] transition-all ${
                          selecionado
                            ? "border-tinta bg-tinta text-white"
                            : "border-linha bg-white text-tinta hover:border-rosa"
                        }`}
                      >
                        <span
                          className={
                            esgotado
                              ? "line-through text-red-500 opacity-100"
                              : ""
                          }
                        >
                          {tam}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* AÇÃO E VERIFICAÇÃO DE ESTOQUE */}
            <div className="space-y-3 pt-2">
              {tamanhoAtualEsgotado ? (
                <div className="space-y-2 animate-fadeIn">
                  {/* Produto inteiro esgotado: o aviso rosa do topo já explica */}
                  <div className={`w-full items-center justify-center gap-2 rounded-2xl bg-amber-50 ${produtoEsgotado ? "hidden" : "flex"} border border-amber-200 py-3.5 px-4 text-xs font-bold text-amber-800`}>
                    <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                    <span>
                      {estoqueMaxAtual === 0
                        ? produtoSemTamanhos
                          ? "Sem disponibilidade no estoque para este produto."
                          : "Sem disponibilidade no estoque para este tamanho."
                        : `Sem disponibilidade no estoque. Você já adicionou todas as ${estoqueMaxAtual} unidades disponíveis ao seu carrinho.`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalAviseMe(true)}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-tinta py-4 text-xs font-black uppercase text-white hover:bg-[#3b3157] transition-colors"
                  >
                    <Bell className="h-4 w-4" /> Avisar-me quando chegar
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleComprarAgora}
                    disabled={adicionando}
                    className="btn-primario w-full py-4 text-base"
                  >
                    {adicionando ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShoppingBag className="h-4 w-4" />
                    )}
                    {adicionando ? "Processando..." : "Comprar agora"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAdicionarCarrinho()}
                    disabled={adicionando}
                    className={`btn-secundario w-full py-3.5 text-base ${
                      sucessoAdicao ? "!border-emerald-300 !bg-emerald-50 !text-emerald-700" : ""
                    }`}
                  >
                    {sucessoAdicao ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <ShoppingBag className="h-4 w-4" />
                    )}
                    {sucessoAdicao ? "Adicionado à sacola" : "Adicionar à sacola"}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="flex items-center gap-2 rounded-2xl bg-[#faf7fc] border border-linha px-3 py-2.5">
                      <Truck className="h-4 w-4 text-tinta flex-shrink-0" />
                      <span className="text-[10px] font-semibold leading-tight text-tinta-suave">
                        Envio para todo o Brasil
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl bg-[#faf7fc] border border-linha px-3 py-2.5">
                      <CreditCard className="h-4 w-4 text-tinta flex-shrink-0" />
                      <span className="text-[10px] font-semibold leading-tight text-tinta-suave">
                        Até 6x sem juros
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl bg-[#faf7fc] border border-linha px-3 py-2.5">
                      <ShieldCheck className="h-4 w-4 text-tinta flex-shrink-0" />
                      <span className="text-[10px] font-semibold leading-tight text-tinta-suave">
                        Compra segura
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* DESCRIÇÃO DO PRODUTO */}
            {produto.descricao && (
              <div className="border-t border-linha pt-5 space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-tinta">
                  Descrição do Produto
                </h3>

                <p className="text-xs text-tinta-suave leading-relaxed whitespace-pre-line">
                  {formatarNomeProduto(produto.descricao)}
                </p>
              </div>
            )}

            {/* DETALHES E INFORMAÇÕES */}
            <div className="border-t border-linha pt-6 space-y-4">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-tinta">
                  Detalhes do produto
                </h3>
                <div className="mt-3 rounded-2xl border border-linha overflow-hidden">
                  {[
                    ["Marca", produto?.marca],
                    ["Tecido", produto?.tecido],
                    ["Material", produto?.material],
                    ["Composição", produto?.composicao],
                    ["Modelagem", produto?.modelagem],
                  ]
                    .filter(([, valor]) => valor !== undefined && valor !== null && String(valor).trim() !== "")
                    .map(([label, valor], index, lista) => (
                      <div
                        key={label}
                        className={`flex items-start justify-between gap-4 px-4 py-3 bg-white ${
                          index < lista.length - 1 ? "border-b border-linha" : ""
                        }`}
                      >
                        <span className="text-[11px] font-bold text-tinta-suave">{label}</span>
                        <span className="text-[11px] font-semibold text-tinta text-right max-w-[65%]">
                          {Array.isArray(valor) ? valor.join(", ") : String(valor)}
                        </span>
                      </div>
                    ))}
                  {![produto?.marca, produto?.tecido, produto?.material, produto?.composicao, produto?.modelagem].some(
                    (valor) => valor !== undefined && valor !== null && String(valor).trim() !== ""
                  ) && (
                    <div className="px-4 py-3 text-[11px] text-tinta-suave">
                      Consulte a descrição acima para conhecer os detalhes desta peça.
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-linha bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#faf7fc] border border-linha">
                      <RotateCcw className="h-5 w-5 text-tinta" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-tinta">
                        Trocas e devoluções
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-tinta-suave">
                        Primeira troca grátis em até 7 dias após o recebimento, conforme as condições da loja. O produto deve estar sem marcas de uso e com as etiquetas originais.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-linha bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#faf7fc] border border-linha">
                      <MessageCircle className="h-5 w-5 text-tinta" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-tinta">
                        Precisa de ajuda?
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-tinta-suave">
                        Nossa equipe pode ajudar com dúvidas sobre o produto, cores, tamanhos e finalização da compra.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-r from-[#fde4ee] via-[#ede5f8] to-[#dff3fd] p-4 text-tinta">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold">
                      Compre com tranquilidade
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-tinta-suave">
                      Confira as opções da peça, escolha a variação desejada e finalize seu pedido com segurança.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-lilas-forte">
                    <PackageCheck className="h-5 w-5" />
                    Pedido acompanhado
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BARRA DE COMPRA FIXA (CELULAR) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(42,35,64,0.25)] backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 leading-tight">
            <span className={`block text-lg font-extrabold ${temPromocao ? "text-rosa-forte" : "text-tinta"}`}>
              {precoAtual.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </span>
            <span className="block truncate text-[11px] text-tinta-suave">
              {produtoSemTamanhos ? "6x sem juros" : `Tamanho ${tamanhoSelecionado || "-"}${corSelecionada ? ` · ${String(corSelecionada).toLowerCase()}` : ""}`}
            </span>
          </div>
          {tamanhoAtualEsgotado ? (
            <button type="button" onClick={() => setModalAviseMe(true)} className="rounded-full bg-tinta px-5 py-3 text-sm font-bold text-white">
              Avise-me
            </button>
          ) : (
            <button type="button" onClick={handleComprarAgora} disabled={adicionando} className="btn-primario px-6 py-3 text-sm">
              {adicionando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
              Comprar
            </button>
          )}
        </div>
      </div>

      {/* MODAL AVISE-ME */}
      {modalAviseMe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl relative">
            <button
              type="button"
              onClick={() => setModalAviseMe(false)}
              className="absolute top-4 right-4 rounded-full p-2 text-tinta-suave hover:bg-[#f3eef8] hover:text-tinta-suave transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <Bell className="h-5 w-5 text-tinta" />
              <h3 className="text-base font-bold text-tinta">
                Avisar quando chegar
              </h3>
            </div>

            <p className="text-xs text-tinta-suave mb-4 leading-relaxed">
              Deixe seus dados para avisarmos assim que {produtoSemTamanhos ? "este produto" : <>o tamanho{" "}<strong>{tamanhoSelecionado}</strong></>} {corSelecionada ? `na cor/modelo ${corSelecionada}` : ""} estiver de volta ao estoque.
            </p>

            {sucessoAviseMe ? (
              <div className="rounded-2xl bg-emerald-50 p-4 text-center text-xs font-bold text-emerald-700 border border-emerald-200">
                ✓ Solicitação enviada com sucesso!
              </div>
            ) : (
              <form onSubmit={handleCadastrarAviseMe} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-tinta-suave block mb-1">
                    E-mail
                  </label>

                  <input
                    type="email"
                    required
                    placeholder="seuemail@exemplo.com"
                    value={emailAviseMe}
                    onChange={(e) => setEmailAviseMe(e.target.value)}
                    className="w-full rounded-xl border border-linha px-3.5 py-2.5 text-xs focus:border-tinta focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-tinta-suave block mb-1">
                    WhatsApp / Telefone
                  </label>

                  <input
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={telefoneAviseMe}
                    onChange={(e) => setTelefoneAviseMe(e.target.value)}
                    className="w-full rounded-xl border border-linha px-3.5 py-2.5 text-xs focus:border-tinta focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={enviandoAviseMe}
                  className="w-full rounded-xl bg-tinta py-3 text-xs font-bold text-white hover:bg-[#3b3157] transition-colors flex items-center justify-center gap-2"
                >
                  {enviandoAviseMe && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Cadastrar Alerta
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
