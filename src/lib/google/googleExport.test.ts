import { describe, expect, it } from 'vitest';
import {
  buildEvent,
  contentHash,
  desiredEvent,
  diffExport,
  eventIdFor,
  reminderMinutes,
  shiftTitle,
  type LinkRow,
} from '../../../supabase/functions/_shared/googleExport';
import { NOW, shiftRow } from '../../test/fakeGoogle';

describe('eventIdFor', () => {
  it('só usa caracteres aceitos pelo Google (a-v, 0-9), é estável e único por plantão', () => {
    const id = eventIdFor('sh_0a1b2c3d-1111-2222-3333-444455556666_2026121007');
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    expect(eventIdFor('sh_1')).toBe(eventIdFor('sh_1'));
    expect(eventIdFor('sh_1')).not.toBe(eventIdFor('sh_2'));
    expect(eventIdFor(`rx_${'a'.repeat(36)}_${'b'.repeat(36)}`).length).toBeLessThanOrEqual(1024);
  });
});

describe('contentHash', () => {
  it('muda quando o conteúdo muda e não muda quando é igual', () => {
    expect(contentHash('abc')).toBe(contentHash('abc'));
    expect(contentHash('abc')).not.toBe(contentHash('abd'));
    expect(contentHash('abc')).toHaveLength(16);
  });
});

describe('reminderMinutes', () => {
  it('diferença em minutos; nulo quando desligado, no passado ou além de 4 semanas', () => {
    expect(reminderMinutes('2026-12-10T10:00:00Z', '2026-12-09T23:00:00Z')).toBe(660);
    expect(reminderMinutes('2026-12-10T10:00:00Z', null)).toBeNull();
    expect(reminderMinutes('2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z')).toBeNull();
    expect(reminderMinutes('2026-12-10T10:00:00Z', '2026-12-10T11:00:00Z')).toBeNull();
    expect(reminderMinutes('2026-12-10T10:00:00Z', '2026-10-01T10:00:00Z')).toBeNull();
  });
});

describe('buildEvent', () => {
  it('título curto, horário no fuso do grupo e lembrete popup', () => {
    const e = buildEvent(shiftRow(0, { tz: 'America/Manaus' }));
    expect(e.summary).toBe('Plantão diurno · UTI');
    expect(e.start).toEqual({ dateTime: '2026-12-10T10:00:00.000Z', timeZone: 'America/Manaus' });
    expect(e.end.dateTime).toBe('2026-12-10T22:00:00.000Z');
    expect(e.reminders).toEqual({ useDefault: false, overrides: [{ method: 'popup', minutes: 660 }] });
    expect(e.id).toBe(eventIdFor('sh_0'));
    expect(e.extendedProperties.private.meuPlantaoShiftId).toBe('sh_0');
    expect(e.description).not.toMatch(/@|\d{11}/);
  });
  it('extra e noturno entram no título; sem lembrete não há popup; fuso inválido vira o padrão', () => {
    expect(shiftTitle({ period: 'night', is_extra: true, group_name: ' PS ' })).toBe('Plantão extra noturno · PS');
    const e = buildEvent(shiftRow(0, { remind_at: null, tz: 'Marte/Olympus' }));
    expect(e.reminders.overrides).toEqual([]);
    expect(e.start.timeZone).toBe('America/Sao_Paulo');
  });
  it('nome de grupo enorme é cortado', () => {
    expect(shiftTitle({ period: 'day', is_extra: false, group_name: 'X'.repeat(200) }).length).toBeLessThan(90);
  });
});

describe('diffExport', () => {
  const link = (i: number, hash: string, endsAt: string): LinkRow => ({
    shift_id: `sh_${i}`,
    google_event_id: eventIdFor(`sh_${i}`),
    content_hash: hash,
    ends_at: endsAt,
  });
  const want = (i: number, over = {}) => desiredEvent(shiftRow(i, over));

  it('cria o que falta, atualiza o que mudou e deixa igual o que não mudou', () => {
    const same = want(1);
    const changed = want(2);
    const plan = diffExport({
      desired: [want(0), same, changed],
      links: [link(1, same.hash, same.endsAt), link(2, 'velho', changed.endsAt)],
      now: NOW,
      exportEnabled: true,
    });
    expect(plan.create.map((d) => d.shiftId)).toEqual(['sh_0']);
    expect(plan.update.map((d) => d.shiftId)).toEqual(['sh_2']);
    expect(plan.remove).toEqual([]);
  });
  it('exclui do Google o plantão futuro que saiu da lista (troca, falta, folga, extra cancelado)', () => {
    const future = want(5);
    const plan = diffExport({
      desired: [],
      links: [link(5, future.hash, future.endsAt)],
      now: NOW,
      exportEnabled: true,
    });
    expect(plan.remove.map((l) => l.shift_id)).toEqual(['sh_5']);
  });
  it('plantão passado que sumiu fica no Google (histórico); só o muito velho sai da tabela', () => {
    const plan = diffExport({
      desired: [],
      links: [link(1, 'h', '2026-12-05T10:00:00.000Z'), link(2, 'h', '2026-01-05T10:00:00.000Z')],
      now: NOW,
      exportEnabled: true,
    });
    expect(plan.remove).toEqual([]);
    expect(plan.forget.map((l) => l.shift_id)).toEqual(['sh_2']);
  });
  it('exportação desligada remove tudo, inclusive os passados', () => {
    const plan = diffExport({
      desired: [],
      links: [link(1, 'h', '2026-12-05T10:00:00.000Z')],
      now: NOW,
      exportEnabled: false,
    });
    expect(plan.remove.map((l) => l.shift_id)).toEqual(['sh_1']);
  });
});
