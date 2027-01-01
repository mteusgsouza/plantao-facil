import type { User } from '../types';

/** Linha de `public.profiles` (ver `supabase/migrations`). */
export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  timezone: string;
  quiet_start: string;
  quiet_end: string;
  onboarded_at: string | null;
}

/** "22:00:00" (Postgres `time`) → "22:00". */
export const hhmmFromTime = (t: string | null | undefined, fallback: string): string =>
  t && /^\d{2}:\d{2}/.test(t) ? t.slice(0, 5) : fallback;

/**
 * Usuário exibido na tela: os dados do mock (grupos, plantões…) continuam, mas nome, e-mail, foto e silêncio vêm do
 * perfil real quando há sessão. Sem perfil, devolve o usuário do mock como está.
 */
export function withProfile(mock: User | undefined, profile: Profile | null | undefined): User | undefined {
  if (!profile) return mock;
  const base: User = mock ?? { id: profile.id, name: '', email: '', quietStart: '22:00', quietEnd: '06:00' };
  return {
    ...base,
    // Sem nome fica vazio: o e-mail é privado e nunca vira nome.
    name: profile.full_name?.trim() || base.name,
    email: profile.email ?? base.email,
    avatarUrl: profile.avatar_url ?? base.avatarUrl,
    quietStart: hhmmFromTime(profile.quiet_start, base.quietStart),
    quietEnd: hhmmFromTime(profile.quiet_end, base.quietEnd),
  };
}
