import { describe, expect, it, vi } from 'vitest';
import type { PersonalEventRow } from '../groups/rows';
import type { PersonalEvent } from '../types';
import {
  eventsToUpload,
  isUuid,
  markUploaded,
  mergePersonalEvents,
  migratedEventId,
  runEventsUpload,
  toPersonalEvent,
} from './personalEvents';

const ME = '11111111-1111-1111-1111-111111111111';
const FROM = new Date('2026-11-01T03:00:00Z');
const UUID_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const ev = (over: Partial<PersonalEvent> = {}): PersonalEvent => ({
  id: 'pe_abc',
  userId: 'u1',
  title: 'Consulta',
  startsAt: '2026-12-10T13:00:00.000Z',
  endsAt: '2026-12-10T14:00:00.000Z',
  allDay: false,
  source: 'manual',
  ...over,
});
const row = (over: Partial<PersonalEventRow> = {}): PersonalEventRow => ({
  id: UUID_A,
  user_id: ME,
  title: 'Do banco',
  starts_at: '2026-12-11T13:00:00+00:00',
  ends_at: '2026-12-11T14:00:00+00:00',
  all_day: false,
  note: null,
  source: 'manual',
  ...over,
});

describe('migratedEventId', () => {
  it('é um uuid válido, determinístico e depende da conta e do id local', () => {
    const a = migratedEventId(ME, 'pe_abc');
    expect(isUuid(a)).toBe(true);
    expect(migratedEventId(ME, 'pe_abc')).toBe(a);
    expect(migratedEventId(ME, 'pe_abd')).not.toBe(a);
    expect(migratedEventId('outra-conta', 'pe_abc')).not.toBe(a);
  });
});

describe('toPersonalEvent', () => {
  it('vira evento do usuário logado (u1), com ISO e nota só se houver', () => {
    expect(toPersonalEvent(row())).toEqual({
      id: UUID_A,
      userId: 'u1',
      title: 'Do banco',
      startsAt: '2026-12-11T13:00:00.000Z',
      endsAt: '2026-12-11T14:00:00.000Z',
      allDay: false,
      source: 'manual',
    });
    expect(toPersonalEvent(row({ note: 'sala 3', source: 'google' }))).toMatchObject({
      note: 'sala 3',
      source: 'google',
    });
  });
});

describe('mergePersonalEvents', () => {
  const merge = (local: PersonalEvent[], rows: PersonalEventRow[] | undefined) =>
    mergePersonalEvents({ local, rows, authUserId: ME, from: FROM });

  it('sem linhas buscadas, nada muda', () => {
    const local = [ev()];
    expect(merge(local, undefined)).toBe(local);
  });

  it('os compromissos do usuário passam a ser os do banco; locais pendentes e antigos ficam; de outros não mudam', () => {
    const other = ev({ id: 'x1', userId: 'u2' });
    const pending = ev({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', pending: true });
    const legacy = ev({ id: 'pe_legacy' });
    const seed = ev({ id: 'pe1' });
    const stale = ev({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' });
    const out = merge([other, pending, legacy, seed, stale], [row()]);
    expect(out.map((e) => e.id)).toEqual([other.id, pending.id, 'pe_legacy', 'pe1', UUID_A]);
  });

  it('é idempotente', () => {
    const local = [ev(), ev({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', pending: true })];
    const once = merge(local, [row()]);
    expect(merge(once, [row()])).toEqual(once);
  });

  it('antigo já enviado (uuid determinístico no banco) não duplica; o do banco vence o pendente de mesmo id', () => {
    const sent = row({ id: migratedEventId(ME, 'pe_abc') });
    expect(merge([ev()], [sent]).map((e) => e.id)).toEqual([sent.id]);
    expect(merge([ev({ id: UUID_A, pending: true })], [row()]).map((e) => e.title)).toEqual(['Do banco']);
  });

  it('uuid sem linha: some se estaria na janela buscada (apagado em outro aparelho), fica se terminou antes dela', () => {
    const recent = ev({ id: UUID_A });
    const old = ev({ id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', endsAt: '2026-09-01T10:00:00.000Z' });
    expect(merge([recent, old], []).map((e) => e.id)).toEqual([old.id]);
  });

  it('ignora linhas de outro usuário', () => {
    expect(merge([], [row({ user_id: 'outro' })])).toEqual([]);
  });
});

describe('eventsToUpload', () => {
  it('envia pendentes (mesmo id) e antigos pe_ (uuid determinístico), limitando título e nota', () => {
    const pending = ev({ id: UUID_A, pending: true, title: ` ${'x'.repeat(130)} `, note: 'n'.repeat(600) });
    const legacy = ev({ id: 'pe_abc', allDay: true });
    const plan = eventsToUpload([pending, legacy], [], ME);
    expect(plan.map((p) => p.localId)).toEqual([UUID_A, 'pe_abc']);
    expect(plan[0].row.title).toHaveLength(120);
    expect(plan[0].row.note).toHaveLength(500);
    expect(plan[1].row).toMatchObject({ id: migratedEventId(ME, 'pe_abc'), all_day: true, note: null });
  });

  it('não envia exemplo, google, outro usuário, inválidos nem o que o banco já tem', () => {
    const inputs = [
      ev({ id: 'pe1' }),
      ev({ id: 'pe_g', source: 'google' }),
      ev({ id: 'pe_o', userId: 'u2' }),
      ev({ id: 'pe_v', endsAt: '2026-12-10T13:00:00.000Z' }),
      ev({ id: 'pe_t', title: '  ' }),
      ev({ id: 'pe_n', startsAt: 'x' }),
      ev({ id: UUID_A }),
      ev({ id: 'pe_abc' }),
    ];
    const known = row({ id: migratedEventId(ME, 'pe_abc') });
    expect(eventsToUpload(inputs, [known], ME)).toEqual([]);
  });
});

describe('markUploaded', () => {
  it('troca o id local pelo do banco e tira o pendente; o resto não muda', () => {
    const a = ev({ id: UUID_A, pending: true });
    const b = ev({ id: 'pe_abc' });
    const c = ev({ id: 'pe_zzz' });
    const [plan0, plan1] = eventsToUpload([a, b], [], ME);
    const out = markUploaded([a, b, c], [plan0, plan1]);
    expect(out[0]).toMatchObject({ id: UUID_A, pending: undefined });
    expect(out[1].id).toBe(migratedEventId(ME, 'pe_abc'));
    expect(out[2]).toBe(c);
  });
});

describe('runEventsUpload', () => {
  const plan = eventsToUpload([ev({ id: UUID_A, pending: true })], [], ME);

  it('envia o lote uma vez; falha não é repetida na mesma sessão', async () => {
    const skip = new Set<string>();
    const send = vi.fn(async () => ({ ok: false }));
    expect((await runEventsUpload(plan, { send, skip })).failed).toHaveLength(1);
    expect(await runEventsUpload(plan, { send, skip })).toEqual({ sent: [], failed: [] });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sucesso devolve o que foi enviado', async () => {
    const send = vi.fn(async () => ({ ok: true }));
    const r = await runEventsUpload(plan, { send, skip: new Set() });
    expect(r.sent).toEqual(plan);
    expect(send).toHaveBeenCalledWith([plan[0].row]);
  });
});
