// Quais formas de entrar a conta tem (A-27). Puro e testado.

export interface AuthIdentity {
  provider: string;
  identity_data?: Record<string, unknown>;
}

export const googleIdentity = (identities: AuthIdentity[] | null | undefined): AuthIdentity | undefined =>
  identities?.find((i) => i.provider === 'google');

export interface ConnectMethod {
  /** `link` = conta sem Google: liga o Google à conta atual, sem trocar de usuário. */
  kind: 'oauth' | 'link';
  /** E-mail da conta Google já ligada (pré-seleciona no consentimento). */
  loginHint: string | null;
}

/** Como pedir a agenda sem cair em outra conta do app. */
export function connectMethod(identities: AuthIdentity[] | null | undefined, email?: string | null): ConnectMethod {
  const google = googleIdentity(identities);
  if (!google) return { kind: 'link', loginHint: null };
  const linked = google.identity_data?.email;
  return { kind: 'oauth', loginHint: typeof linked === 'string' ? linked : (email ?? null) };
}
