import { Resend } from "resend";

// Cria o cliente do Resend só quando um e-mail for enviado.
// Criar na importação derrubava o build e as rotas que importam este
// arquivo quando RESEND_API_KEY não estava configurada.
let instancia: Resend | null = null;

export function obterResend(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY não configurada nas variáveis de ambiente.");
  }
  instancia ??= new Resend(apiKey);
  return instancia;
}
