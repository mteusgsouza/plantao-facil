import type { Group } from './types';

/** Normaliza um código de convite: sem espaços e em maiúsculas. */
export const normalizeInviteCode = (raw: string): string => raw.replace(/\s+/g, '').toUpperCase();

/** Extrai o código de um texto digitado: o próprio código, `?code=XXX` ou o último trecho de um link. */
export function inviteCodeFromInput(input: string): string {
  const text = input.trim();
  const query = /[?&](?:code|codigo|convite)=([^&#\s]+)/i.exec(text);
  if (query) return normalizeInviteCode(decodeURIComponent(query[1]!));
  if (/^https?:\/\/|\//i.test(text)) {
    const last =
      text
        .replace(/[?#].*$/, '')
        .split('/')
        .filter(Boolean)
        .pop() ?? '';
    return normalizeInviteCode(decodeURIComponent(last));
  }
  return normalizeInviteCode(text);
}

/** Acha o grupo pelo código de convite (qualquer caixa/espaços) ou por um link que o contenha. Sem match: `undefined`. */
export function findGroupByInvite(groups: Group[], input: string): Group | undefined {
  const code = inviteCodeFromInput(input);
  if (!code) return undefined;
  return groups.find((g) => g.inviteCode && normalizeInviteCode(g.inviteCode) === code);
}

/** Código novo para um grupo: iniciais do nome (até 3 letras) + 4 dígitos derivados do id, sem repetir os existentes. */
export function generateInviteCode(name: string, id: string, existing: string[]): string {
  const initials =
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^A-Za-z]+/)
      .filter((w) => w.length > 2)
      .map((w) => w[0]!.toUpperCase())
      .join('')
      .slice(0, 3) || 'GRP';
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) % 10000;
  const taken = new Set(existing.map(normalizeInviteCode));
  for (let i = 0; i < 10000; i++) {
    const code = `${initials}-${String((hash + i) % 10000).padStart(4, '0')}`;
    if (!taken.has(code)) return code;
  }
  return `${initials}-${id}`;
}

/** Link de convite (G-08): abre o onboarding com o código; o login com Google o preserva (`postLoginPath`). */
export const inviteLink = (origin: string, code: string): string =>
  `${origin}/onboarding?code=${encodeURIComponent(normalizeInviteCode(code))}`;

/** Mensagem que acompanha o link na folha de compartilhar (WhatsApp, SMS…). */
export const inviteShareText = (groupName: string): string =>
  `Entra no grupo ${groupName} no Meu Plantão para a gente acompanhar a escala e combinar trocas:`;
