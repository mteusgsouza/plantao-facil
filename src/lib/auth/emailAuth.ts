// Login com e-mail e senha (A-27): validação e mensagens puras. A cola com o Supabase fica em `emailApi.ts`.

/** Igual a `minimum_password_length` do Supabase (`supabase/config.jsonc` e painel). */
export const MIN_PASSWORD_LENGTH = 8;
export const CODE_LENGTH = 6;
/** Espera entre envios de código (padrão do Supabase em produção). */
export const RESEND_WAIT_SECONDS = 60;

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const emailError = (value: string): string | null =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value)) ? null : 'Digite um e-mail válido.';

export const newPasswordError = (value: string): string | null =>
  value.length >= MIN_PASSWORD_LENGTH ? null : `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;

/** Só os números, no máximo 6 (aceita colar "123 456"). */
export const cleanCode = (value: string): string => value.replace(/\D/g, '').slice(0, CODE_LENGTH);

export const codeError = (value: string): string | null =>
  cleanCode(value).length === CODE_LENGTH ? null : `Digite o código de ${CODE_LENGTH} números.`;

/** Erro do Supabase Auth, só com o que interessa para a mensagem. */
export interface AuthFailure {
  code?: string;
  name?: string;
  status?: number;
}

const RATE_SEND = 'Muitos envios em pouco tempo. Espere um pouco antes de pedir outro código.';

const MESSAGES: Record<string, string> = {
  invalid_credentials:
    'E-mail ou senha incorretos. Se você criou a conta com o Google, entre por ele ou crie uma senha em "Esqueci a senha".',
  weak_password: `Senha fraca. Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres e evite senhas comuns.`,
  same_password: 'A nova senha precisa ser diferente da anterior.',
  otp_expired: 'Código errado ou vencido. Confira os números ou peça outro código.',
  over_email_send_rate_limit: RATE_SEND,
  over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  email_address_invalid: 'Esse e-mail não é aceito. Confira se está certo.',
};

/**
 * Cadastro com e-mail que já tem conta conta como envio feito: a tela do código é a mesma e não revela a conta (A-27).
 * O Supabase só esconde isso sozinho com "Confirm email" e "Confirm phone" ligados.
 */
export const hideExistingAccount = (error: AuthFailure | null): AuthFailure | null =>
  error?.code === 'user_already_exists' || error?.code === 'email_exists' ? null : error;

const NETWORK_MESSAGE = 'Sem conexão. Confira a internet e tente de novo.';
const UNKNOWN_MESSAGE = 'Não deu certo. Tente de novo em instantes.';

// `status` 0 = o pedido nem chegou (o supabase-js também chama 5xx de "retryable", e aí há conexão).
const isNetwork = (e: AuthFailure) => e.status === 0 || e.name === 'TypeError';

export function authErrorMessage(error: AuthFailure): string {
  const known = error.code ? MESSAGES[error.code] : undefined;
  if (known) return known;
  return isNetwork(error) ? NETWORK_MESSAGE : UNKNOWN_MESSAGE;
}
