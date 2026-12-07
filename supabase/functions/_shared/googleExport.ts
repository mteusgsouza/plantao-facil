// Exportação dos plantões para a agenda "Plantões" do Google (V-05, A-18). Funções puras: montagem do evento
// (título curto, fuso do grupo, lembrete popup) e o diff entre o que deve existir e o que já foi criado.
import { safeTz } from './googleTime.ts';

/** Linha de `google_sync_shifts` (plantões atuais do usuário, com o horário do lembrete já calculado no banco). */
export interface ShiftRow {
  shift_id: string;
  group_name: string;
  period: 'day' | 'night';
  starts_at: string;
  ends_at: string;
  tz: string;
  is_extra: boolean;
  remind_at: string | null;
}

/** Linha de `google_event_links`. */
export interface LinkRow {
  shift_id: string;
  google_event_id: string;
  content_hash: string;
  ends_at: string;
}

export interface GoogleEventBody {
  id: string;
  status: 'confirmed';
  summary: string;
  description: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  transparency: 'opaque';
  reminders: { useDefault: false; overrides: { method: 'popup'; minutes: number }[] };
  extendedProperties: { private: { meuPlantaoShiftId: string } };
}

export interface DesiredEvent {
  shiftId: string;
  endsAt: string;
  hash: string;
  body: GoogleEventBody;
}

const MAX_REMINDER_MINUTES = 40320; // limite do Google: 4 semanas
const GROUP_NAME_MAX = 60;
export const KEEP_PAST_DAYS = 35;

/**
 * Id do evento no Google, determinístico (idempotência): "plt" + hex do id do plantão. O Google só aceita ids em
 * base32hex (`a-v`, `0-9`); hex cabe nisso.
 */
export function eventIdFor(shiftId: string): string {
  let hex = '';
  for (const byte of new TextEncoder().encode(shiftId)) hex += byte.toString(16).padStart(2, '0');
  return `plt${hex}`;
}

/** Hash FNV-1a (duas passagens, 64 bits) só para detectar mudança de conteúdo; não é criptografia. */
export function contentHash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b) ^ (a >>> 13);
  }
  return `${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`;
}

/** Minutos antes do início para o popup; `null` = sem lembrete (desligado, no passado ou além do limite do Google). */
export function reminderMinutes(startsAt: string, remindAt: string | null): number | null {
  if (!remindAt) return null;
  const minutes = Math.round((new Date(startsAt).getTime() - new Date(remindAt).getTime()) / 60_000);
  return minutes > 0 && minutes <= MAX_REMINDER_MINUTES ? minutes : null;
}

export function shiftTitle(s: Pick<ShiftRow, 'period' | 'is_extra' | 'group_name'>): string {
  const kind = s.is_extra ? 'Plantão extra' : 'Plantão';
  return `${kind} ${s.period === 'day' ? 'diurno' : 'noturno'} · ${s.group_name.trim().slice(0, GROUP_NAME_MAX)}`;
}

export function buildEvent(s: ShiftRow): GoogleEventBody {
  const tz = safeTz(s.tz);
  const minutes = reminderMinutes(s.starts_at, s.remind_at);
  return {
    id: eventIdFor(s.shift_id),
    status: 'confirmed',
    summary: shiftTitle(s),
    description: 'Criado pelo Meu Plantão. Mudanças feitas aqui são substituídas quando o plantão mudar no app.',
    start: { dateTime: new Date(s.starts_at).toISOString(), timeZone: tz },
    end: { dateTime: new Date(s.ends_at).toISOString(), timeZone: tz },
    transparency: 'opaque',
    reminders: { useDefault: false, overrides: minutes === null ? [] : [{ method: 'popup', minutes }] },
    extendedProperties: { private: { meuPlantaoShiftId: s.shift_id } },
  };
}

export function desiredEvent(s: ShiftRow): DesiredEvent {
  const body = buildEvent(s);
  return {
    shiftId: s.shift_id,
    endsAt: new Date(s.ends_at).toISOString(),
    hash: contentHash(JSON.stringify(body)),
    body,
  };
}

export interface ExportPlan {
  create: DesiredEvent[];
  update: DesiredEvent[];
  /** Eventos que devem sair do Google (plantão trocado, ausente, folga, cancelado, ou exportação desligada). */
  remove: LinkRow[];
  /** Vínculos de plantões já passados e velhos: só saem da tabela, sem chamar o Google. */
  forget: LinkRow[];
}

/**
 * O que criar, atualizar e excluir no Google. Plantão passado nunca é apagado do Google por sumir da lista (o
 * histórico fica); só deixa de existir quando a exportação é desligada. Vínculos passados muito velhos são esquecidos.
 */
export function diffExport(args: {
  desired: DesiredEvent[];
  links: LinkRow[];
  now: Date;
  exportEnabled: boolean;
}): ExportPlan {
  const { desired, links, now, exportEnabled } = args;
  const byShift = new Map(links.map((l) => [l.shift_id, l]));
  const wanted = new Map(desired.map((d) => [d.shiftId, d]));
  const nowMs = now.getTime();
  const plan: ExportPlan = { create: [], update: [], remove: [], forget: [] };

  for (const d of wanted.values()) {
    const link = byShift.get(d.shiftId);
    if (!link) plan.create.push(d);
    else if (link.content_hash !== d.hash) plan.update.push(d);
  }
  const oldMs = KEEP_PAST_DAYS * 86_400_000;
  for (const link of links) {
    if (wanted.has(link.shift_id)) continue;
    const endsMs = new Date(link.ends_at).getTime();
    if (!exportEnabled || endsMs > nowMs) plan.remove.push(link);
    else if (endsMs < nowMs - oldMs) plan.forget.push(link);
  }
  return plan;
}
