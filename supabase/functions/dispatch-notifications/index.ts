// Edge Function `dispatch-notifications` (Deno): envia por Web Push as notificações vencidas e ainda não despachadas.
// Chamada a cada minuto pelo pg_cron/pg_net (supabase/cron/notifications.cron.sql) com o cabeçalho `x-cron-secret`.
// Regras: N-06, N-07, V-03, A-17. Esta função NÃO é chamada pelo app: é deployada com `--no-verify-jwt` e se protege
// pelo segredo do cron (comparação em tempo constante).
//
// Segredos (`npx supabase secrets set`, nunca no repositório): CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT (ex.: mailto:contato@seu-dominio). SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY o Supabase já injeta.
//
// O formato do payload espelha `PushPayload` em src/lib/notifications/push.ts (lido por public/sw.js).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

interface DueRow {
  notification_id: string;
  title: string;
  body: string;
  link: string | null;
  urgent: boolean;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Comparação em tempo constante (não vaza o tamanho do prefixo certo). */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Só caminhos internos do app: nunca uma URL externa vinda do banco. */
const safeLink = (link: string | null) => (link && /^\/[^/]/.test(link) ? link : '/notificacoes');

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  const secret = Deno.env.get('CRON_SECRET') ?? '';
  if (!secret || !sameSecret(req.headers.get('x-cron-secret') ?? '', secret))
    return json({ error: 'Não autorizado.' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!url || !serviceKey || !vapidPublic || !vapidPrivate || !subject) {
    return json({ error: 'Função sem configuração (segredos VAPID ausentes).' }, 500);
  }
  webpush.setVapidDetails(subject, vapidPublic, vapidPrivate);

  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('claim_due_notifications', { p_limit: 200 });
  if (error) return json({ error: error.message }, 500);

  const rows = (data ?? []) as DueRow[];
  const expired: string[] = [];
  let sent = 0;
  let failed = 0;

  await Promise.all(
    rows.map(async (r) => {
      const payload = JSON.stringify({ id: r.notification_id, title: r.title, body: r.body, link: safeLink(r.link) });
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, {
          TTL: 60 * 60 * 12,
          urgency: r.urgent ? 'high' : 'normal',
        });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) expired.push(r.endpoint);
        else failed++;
      }
    }),
  );

  if (expired.length > 0) {
    const { error: delError } = await sb.from('push_subscriptions').delete().in('endpoint', expired);
    if (delError) failed++;
  }
  return json({ claimed: rows.length, sent, failed, removed: expired.length });
});
