import { supabaseBrowser } from '../supabase/client';
import type { EventUpload } from './personalEvents';

export const PERSONAL_EVENT_COLUMNS = 'id, user_id, title, starts_at, ends_at, all_day, note, source';

/** Busca os compromissos do próprio usuário (o RLS garante) que terminam desde `from` (ISO). */
export const selectPersonalEvents = (from: string) =>
  supabaseBrowser().from('personal_events').select(PERSONAL_EVENT_COLUMNS).gte('ends_at', from);

/** Envia compromissos; reenviar o mesmo id é inofensivo (ignora duplicados). `user_id` e `source` vêm do banco. */
export async function insertPersonalEventsRemote(rows: EventUpload['row'][]): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabaseBrowser()
    .from('personal_events')
    .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deletePersonalEventRemote(id: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabaseBrowser().from('personal_events').delete().eq('id', id);
  return error ? { ok: false, error: error.message } : { ok: true };
}
