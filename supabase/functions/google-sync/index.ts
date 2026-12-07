// Edge Function `google-sync` (Deno): sincroniza a integração com o Google Agenda (V-05, A-18, V-03).
//   * Chamada pelo APP (JWT do usuário): `{ "action": "sync" }` (padrão) sincroniza o próprio usuário agora;
//     `{ "action": "disconnect", "deleteCalendar": true|false }` desliga (revoga, apaga token e importados e,
//     se pedido, a agenda "Plantões").
//   * Chamada pelo pg_cron/pg_net (cabeçalho `x-cron-secret`, supabase/cron/google-sync.cron.sql) a cada minuto:
//     sincroniza quem está vencido (`google_claim_due`: mudou a escala, ou 15 min desde a última vez).
// Deploy com `--no-verify-jwt` (o JWT do app e o segredo do cron são conferidos aqui dentro). Toda a lógica está em
// ../_shared (pura, testada no Vitest); este arquivo só liga o banco e o `fetch`.
//
// Segredos (`npx supabase secrets set`, nunca no repositório): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (o mesmo
// cliente OAuth do login com Google) e CRON_SECRET (o mesmo da `dispatch-notifications`). SUPABASE_URL e
// SUPABASE_SERVICE_ROLE_KEY o Supabase já injeta. O refresh token vem do Vault pela RPC `google_get_refresh_token`.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { withRetry } from '../_shared/googleRetry.ts';
import { disconnectUser, syncUser, type Integration, type ResultPatch, type SyncStore } from '../_shared/googleSync.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Comparação em tempo constante (não vaza o tamanho do prefixo certo). */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const CHUNK = 200;
const chunks = <T>(list: T[]): T[][] =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));
function must<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message);
  return res;
}

function makeStore(sb: SupabaseClient): SyncStore {
  return {
    async loadIntegration(userId) {
      const { data } = must(
        await sb
          .from('google_integrations')
          .select('status, calendar_id, export_enabled, import_enabled, last_sync_at')
          .eq('user_id', userId)
          .maybeSingle(),
      );
      if (!data) return null;
      const { data: profile } = await sb.from('profiles').select('timezone').eq('id', userId).maybeSingle();
      return {
        status: data.status,
        calendarId: data.calendar_id,
        exportEnabled: data.export_enabled,
        importEnabled: data.import_enabled,
        lastSyncAt: data.last_sync_at,
        tz: profile?.timezone ?? 'America/Sao_Paulo',
      } as Integration;
    },
    async getRefreshToken(userId) {
      const { data } = must(await sb.rpc('google_get_refresh_token', { p_user: userId }));
      return (data as string | null) ?? null;
    },
    async shifts(userId, from, to) {
      const { data } = must(
        await sb.rpc('google_sync_shifts', { p_user: userId, p_from: from.toISOString(), p_to: to.toISOString() }),
      );
      return data ?? [];
    },
    async links(userId) {
      const { data } = must(
        await sb
          .from('google_event_links')
          .select('shift_id, google_event_id, content_hash, ends_at')
          .eq('user_id', userId),
      );
      return data ?? [];
    },
    async upsertLinks(userId, rows) {
      must(
        await sb.from('google_event_links').upsert(
          rows.map((r) => ({ ...r, user_id: userId })),
          { onConflict: 'user_id,shift_id' },
        ),
      );
    },
    async deleteLinks(userId, shiftIds) {
      if (shiftIds === 'all') {
        must(await sb.from('google_event_links').delete().eq('user_id', userId));
        return;
      }
      for (const part of chunks(shiftIds)) {
        must(await sb.from('google_event_links').delete().eq('user_id', userId).in('shift_id', part));
      }
    },
    async importedEvents(userId) {
      const { data } = must(
        await sb
          .from('personal_events')
          .select('id, external_id, title, starts_at, ends_at, all_day, external_updated_at')
          .eq('user_id', userId)
          .eq('source', 'google')
          .range(0, 4999),
      );
      return data ?? [];
    },
    async upsertImported(userId, rows) {
      for (const part of chunks(rows)) {
        must(
          await sb.from('personal_events').upsert(
            part.map((r) => ({ ...r, user_id: userId, source: 'google' })),
            { onConflict: 'user_id,external_id' },
          ),
        );
      }
    },
    async deleteImported(userId, ids) {
      for (const part of chunks(ids)) {
        must(await sb.from('personal_events').delete().eq('user_id', userId).eq('source', 'google').in('id', part));
      }
    },
    async saveResult(userId, patch: ResultPatch) {
      const row: Record<string, unknown> = {};
      if (patch.calendarId !== undefined) row.calendar_id = patch.calendarId;
      if (patch.grantedScopes) row.granted_scopes = patch.grantedScopes;
      if (patch.lastSyncAt) row.last_sync_at = patch.lastSyncAt;
      if (patch.lastError !== undefined) row.last_error = patch.lastError;
      if (patch.status) row.status = patch.status;
      if (patch.requeue) row.next_sync_at = new Date().toISOString();
      if (Object.keys(row).length) must(await sb.from('google_integrations').update(row).eq('user_id', userId));
    },
    async purge(userId, forgetCalendar, reason) {
      must(await sb.rpc('google_purge', { p_user: userId, p_forget_calendar: forgetCalendar, p_reason: reason }));
    },
    async tryLock(userId) {
      const { data } = must(await sb.rpc('google_try_lock', { p_user: userId }));
      return data === true;
    },
    async unlock(userId) {
      must(await sb.rpc('google_unlock', { p_user: userId }));
    },
  };
}

const TIME_BUDGET_MS = 110_000;
const CRON_CONCURRENCY = 3;

async function runCron(sb: SupabaseClient, deps: Omit<Parameters<typeof syncUser>[1], 'now'>) {
  const { data, error } = await sb.rpc('google_claim_due', { p_limit: 50 });
  if (error) return json({ error: error.message }, 500);
  const users = ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const started = Date.now();
  let ok = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < users.length && Date.now() - started < TIME_BUDGET_MS) {
      const userId = users[next++];
      try {
        await syncUser(userId, { ...deps, now: new Date() });
        ok++;
      } catch {
        // Falha isolada (rede/banco): a próxima rodada tenta de novo (next_sync_at já foi empurrado em 15 min).
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CRON_CONCURRENCY, users.length) }, worker));
  return json({ claimed: users.length, ok, failed });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const clientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  if (!url || !serviceKey || !clientId || !clientSecret) {
    return json({ error: 'Função sem configuração (segredos do Google ausentes).' }, 500);
  }
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const deps = {
    store: makeStore(sb),
    // Limite de taxa (403/429) e 5xx do Google: tenta de novo com espera (1 s, 2 s, 4 s).
    fetch: withRetry((i: string, init?: RequestInit) => fetch(i, init)),
    clientId,
    clientSecret,
    log: (m: string) => console.error(m),
  };

  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const sentSecret = req.headers.get('x-cron-secret');
  if (sentSecret !== null) {
    if (!cronSecret || !sameSecret(sentSecret, cronSecret)) return json({ error: 'Não autorizado.' }, 401);
    return runCron(sb, deps);
  }

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } };
  if (!auth.user) return json({ error: 'Faça login para continuar.' }, 401);

  const body = (await req.json().catch(() => ({}))) as { action?: string; deleteCalendar?: boolean };
  try {
    if (body.action === 'disconnect') {
      return json(await disconnectUser(auth.user.id, { ...deps, deleteCalendar: body.deleteCalendar === true }));
    }
    return json(await syncUser(auth.user.id, { ...deps, now: new Date(), minIntervalMs: 10_000 }));
  } catch {
    return json({ error: 'Não foi possível sincronizar agora.' }, 500);
  }
});
