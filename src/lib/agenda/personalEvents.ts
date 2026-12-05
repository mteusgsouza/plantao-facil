import { CURRENT_USER_ID } from '../mock/seed';
import type { PersonalEventRow } from '../groups/rows';
import type { PersonalEvent } from '../types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string): boolean => UUID.test(id);

/** Compromissos criados no app antes da Fase 4 (`newId('pe')`); os do seed (`pe1`…) são só de exemplo. */
const isLegacyLocalId = (id: string): boolean => id.startsWith('pe_');

const TITLE_MAX = 120;
const NOTE_MAX = 500;

/** Hash de 32 bits (cyrb53 reduzido) com semente, para formar um uuid determinístico. */
function hash32(text: string, seed: number): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return (h1 >>> 0) ^ (h2 >>> 0);
}

/**
 * uuid determinístico (formato v4) para um compromisso local antigo: o mesmo `localId` da mesma conta sempre vira o
 * mesmo id no banco. Assim reenviar é inofensivo (`on conflict do nothing`) e a mesclagem reconhece o que já subiu.
 */
export function migratedEventId(authUserId: string, localId: string): string {
  const hex = [0, 1, 2, 3]
    .map((n) => (hash32(`${authUserId}:${localId}`, n) >>> 0).toString(16).padStart(8, '0'))
    .join('');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function toPersonalEvent(r: PersonalEventRow): PersonalEvent {
  return {
    id: r.id,
    userId: CURRENT_USER_ID,
    title: r.title,
    startsAt: new Date(r.starts_at).toISOString(),
    endsAt: new Date(r.ends_at).toISOString(),
    allDay: r.all_day,
    source: r.source,
    ...(r.note ? { note: r.note } : {}),
  };
}

export interface MergeEventsInput {
  local: PersonalEvent[];
  rows: PersonalEventRow[] | undefined;
  authUserId: string;
  /** Início da janela buscada: compromissos que terminam antes dele não vêm do banco e ficam como cópia local. */
  from: Date;
}

/**
 * Compromissos do usuário logado = os do banco + os locais que ainda não subiram (pendentes e antigos sem uuid).
 * Pura e idempotente. Os de outros usuários (exemplo) não mudam. Sem `rows` (não buscados) nada muda.
 */
export function mergePersonalEvents({ local, rows, authUserId, from }: MergeEventsInput): PersonalEvent[] {
  if (!rows) return local;
  const remoteIds = new Set(rows.map((r) => r.id));
  const fromMs = from.getTime();
  const keep = local.filter((ev) => {
    if (ev.userId !== CURRENT_USER_ID) return true;
    if (!isUuid(ev.id)) return !remoteIds.has(migratedEventId(authUserId, ev.id));
    if (remoteIds.has(ev.id)) return false;
    // uuid sem linha no banco: só some se estaria na janela buscada (apagado em outro aparelho); pendente fica.
    return !!ev.pending || new Date(ev.endsAt).getTime() < fromMs;
  });
  return [...keep, ...rows.filter((r) => r.user_id === authUserId).map(toPersonalEvent)];
}

/** Linha pronta para o insert (colunas liberadas ao app; `user_id` e `source` vêm do banco). */
export interface EventUpload {
  /** id local atual do compromisso (vira `remoteId` depois do envio). */
  localId: string;
  row: { id: string; title: string; starts_at: string; ends_at: string; all_day: boolean; note: string | null };
}

const validRange = (ev: PersonalEvent) => {
  const a = new Date(ev.startsAt).getTime();
  const b = new Date(ev.endsAt).getTime();
  return !Number.isNaN(a) && !Number.isNaN(b) && b > a;
};

/**
 * Compromissos locais do usuário logado que o banco ainda não tem: os criados neste aparelho (`pending`, id uuid) e os
 * antigos (`pe_…`, que ganham um uuid determinístico). Inválidos (sem título, fim antes do início) ficam de fora.
 */
export function eventsToUpload(local: PersonalEvent[], rows: PersonalEventRow[], authUserId: string): EventUpload[] {
  const remoteIds = new Set(rows.map((r) => r.id));
  const out: EventUpload[] = [];
  for (const ev of local) {
    if (ev.userId !== CURRENT_USER_ID || ev.source !== 'manual' || !validRange(ev) || !ev.title.trim()) continue;
    const pending = isUuid(ev.id) && !!ev.pending;
    if (!pending && !isLegacyLocalId(ev.id)) continue;
    const id = pending ? ev.id : migratedEventId(authUserId, ev.id);
    if (remoteIds.has(id)) continue;
    out.push({
      localId: ev.id,
      row: {
        id,
        title: ev.title.trim().slice(0, TITLE_MAX),
        starts_at: ev.startsAt,
        ends_at: ev.endsAt,
        all_day: ev.allDay,
        note: ev.note ? ev.note.slice(0, NOTE_MAX) : null,
      },
    });
  }
  return out;
}

/** Depois do envio: o compromisso local passa a ter o id do banco e deixa de ser pendente (a mesclagem o dedupa). */
export function markUploaded(local: PersonalEvent[], sent: EventUpload[]): PersonalEvent[] {
  const byLocal = new Map(sent.map((u) => [u.localId, u.row.id]));
  return local.map((ev) => {
    const id = byLocal.get(ev.id);
    if (!id) return ev;
    return { ...ev, id, pending: undefined };
  });
}

export interface UploadDeps {
  send: (rows: EventUpload['row'][]) => Promise<{ ok: boolean }>;
  /** ids locais já tentados nesta sessão (em andamento ou que falharam): não reenviar. */
  skip: Set<string>;
}

/** Envia o lote de uma vez (tudo ou nada). Falha deixa tudo local; não é repetida na mesma sessão. */
export async function runEventsUpload(
  plan: EventUpload[],
  deps: UploadDeps,
): Promise<{ sent: EventUpload[]; failed: EventUpload[] }> {
  const todo = plan.filter((u) => !deps.skip.has(u.localId));
  if (!todo.length) return { sent: [], failed: [] };
  for (const u of todo) deps.skip.add(u.localId);
  const r = await deps.send(todo.map((u) => u.row));
  return r.ok ? { sent: todo, failed: [] } : { sent: [], failed: todo };
}
