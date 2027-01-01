'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '../supabase/client';
import type { Profile } from './profile';
import { onProfileChange } from './profileEvents';

const COLUMNS = 'id, full_name, email, avatar_url, timezone, quiet_start, quiet_end, onboarded_at';

/** Perfil (`public.profiles`) do usuário logado; acompanha login/logout. `null` sem sessão ou antes de carregar. */
export function useAuthProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let alive = true;
    const load = async (userId: string | undefined) => {
      if (!userId) {
        if (alive) setProfile(null);
      } else {
        const { data } = await supabase.from('profiles').select(COLUMNS).eq('id', userId).maybeSingle<Profile>();
        if (alive) setProfile(data ?? null);
      }
      if (alive) setLoading(false);
    };
    supabase.auth.getUser().then(({ data }) => load(data.user?.id));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void load(session?.user?.id);
    });
    const stopListening = onProfileChange((id, patch) =>
      setProfile((current) => (current?.id === id ? { ...current, ...patch } : current)),
    );
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
      stopListening();
    };
  }, []);

  return { profile, loading };
}

/** Atualiza campos do próprio perfil (o RLS só permite a própria linha). */
export async function updateMyProfile(id: string, patch: Partial<Pick<Profile, 'full_name' | 'onboarded_at'>>) {
  const { error } = await supabaseBrowser().from('profiles').update(patch).eq('id', id);
  return { ok: !error, error: error?.message };
}

/** Login com Google (OAuth): volta em `/auth/callback`, que troca o código pela sessão. */
export async function signInWithGoogle(next?: string | null) {
  const callback = new URL('/auth/callback', window.location.origin);
  if (next) callback.searchParams.set('next', next);
  return supabaseBrowser().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: callback.toString(),
      queryParams: { access_type: 'offline', prompt: 'consent' },
    },
  });
}

/** Sai da conta (limpa os cookies de sessão). */
export async function signOut() {
  return supabaseBrowser().auth.signOut();
}
