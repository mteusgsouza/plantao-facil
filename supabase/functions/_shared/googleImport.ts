// Importação dos eventos da agenda principal do Google para `personal_events` (V-01, V-04, V-05, A-18). Funções puras:
// conversão do evento do Google (só título, horário e dia inteiro) e o diff com o que já foi importado.
import { safeTz, zonedMidnight } from './googleTime.ts';

/** Campos pedidos ao Google (`fields`): nada de convidados, descrição, local ou links. */
export const EVENT_FIELDS = 'nextPageToken,items(id,status,summary,start,end,updated,eventType)';

export interface GoogleEventItem {
  id?: string;
  status?: string;
  summary?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  updated?: string;
  eventType?: string;
}

/** Linha pronta para `personal_events` (sem `user_id`/`source`, que quem grava define). */
export interface ImportRow {
  external_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  external_updated_at: string | null;
}

/** Linha já importada (com o `id` do banco, para apagar). */
export interface ExistingRow extends ImportRow {
  id: string;
}

const TITLE_MAX = 120;
const MINUTE = 60_000;
const SKIPPED_TYPES = new Set(['workingLocation']);

const iso = (d: Date) => d.toISOString();
const validDate = (d: Date) => !Number.isNaN(d.getTime());

/** Converte um evento do Google; `null` = ignorar (cancelado, sem horário, local de trabalho). */
export function mapGoogleEvent(item: GoogleEventItem, tzInput?: string | null): ImportRow | null {
  if (!item.id || item.status === 'cancelled' || (item.eventType && SKIPPED_TYPES.has(item.eventType))) return null;
  const tz = safeTz(tzInput);
  const title = (item.summary ?? '').trim().slice(0, TITLE_MAX) || '(Sem título)';
  const updated = item.updated && validDate(new Date(item.updated)) ? iso(new Date(item.updated)) : null;
  const base = { external_id: item.id, title, external_updated_at: updated };

  if (item.start?.date) {
    // Dia inteiro: o fim do Google é exclusivo; no app termina às 23:59 do último dia (igual ao compromisso manual).
    const start = zonedMidnight(item.start.date, tz);
    const endDate = item.end?.date ? zonedMidnight(item.end.date, tz) : null;
    if (!validDate(start)) return null;
    let end =
      endDate && validDate(endDate)
        ? new Date(endDate.getTime() - MINUTE)
        : new Date(start.getTime() + 24 * 60 * MINUTE - MINUTE);
    if (end <= start) end = new Date(start.getTime() + 24 * 60 * MINUTE - MINUTE);
    return { ...base, starts_at: iso(start), ends_at: iso(end), all_day: true };
  }
  if (item.start?.dateTime && item.end?.dateTime) {
    const start = new Date(item.start.dateTime);
    let end = new Date(item.end.dateTime);
    if (!validDate(start) || !validDate(end)) return null;
    if (end <= start) end = new Date(start.getTime() + MINUTE);
    return { ...base, starts_at: iso(start), ends_at: iso(end), all_day: false };
  }
  return null;
}

export interface ImportPlan {
  insert: ImportRow[];
  update: ImportRow[];
  /** `id` (do banco) dos importados a apagar: sumiram do Google, ou já passaram da janela. */
  removeIds: string[];
}

const same = (a: ImportRow, b: ImportRow) =>
  a.title === b.title &&
  a.all_day === b.all_day &&
  iso(new Date(a.starts_at)) === iso(new Date(b.starts_at)) &&
  iso(new Date(a.ends_at)) === iso(new Date(b.ends_at));

/**
 * O que inserir, atualizar e remover. `complete` = a listagem do Google veio inteira: só então o que sumiu é removido
 * (listagem cortada nunca apaga). Importados que terminaram antes de `windowFrom` saem sempre (fora da janela do app).
 */
export function diffImport(args: {
  remote: ImportRow[];
  existing: ExistingRow[];
  complete: boolean;
  windowFrom: Date;
}): ImportPlan {
  const { remote, existing, complete, windowFrom } = args;
  const remoteById = new Map(remote.map((r) => [r.external_id, r]));
  const existingById = new Map(existing.map((e) => [e.external_id, e]));
  const plan: ImportPlan = { insert: [], update: [], removeIds: [] };

  for (const r of remoteById.values()) {
    const e = existingById.get(r.external_id);
    if (!e) plan.insert.push(r);
    else if (!same(e, r)) plan.update.push(r);
  }
  for (const e of existing) {
    const gone = complete && !remoteById.has(e.external_id);
    if (gone || new Date(e.ends_at).getTime() < windowFrom.getTime()) plan.removeIds.push(e.id);
  }
  return plan;
}
