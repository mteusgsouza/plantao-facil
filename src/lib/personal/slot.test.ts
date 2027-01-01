import { describe, expect, it } from 'vitest';
import { initialSlotDraft, isSlotReady, periodStart, slotPayload, withPeriod, withStart } from './slot';

describe('plantão avulso pessoal', () => {
  it('usa o início da escala ou 07h/19h', () => {
    expect(periodStart('day')).toBe('07:00');
    expect(periodStart('night')).toBe('19:00');
    expect(periodStart('night', { nightStart: '20:00' })).toBe('20:00');
    expect(periodStart('day', {})).toBe('07:00');
  });

  it('rascunho inicial e troca de turno levam o início padrão', () => {
    const d = initialSlotDraft('2026-12-10', { dayStart: '06:00', nightStart: '18:00' });
    expect(d).toEqual({ date: '2026-12-10', period: 'day', start: '06:00', hours: 12 });
    expect(withPeriod(d, 'night', { dayStart: '06:00', nightStart: '18:00' })).toMatchObject({
      period: 'night',
      start: '18:00',
    });
  });

  it('isSlotReady pede dia, horário e duração de 1 a 24h', () => {
    const d = initialSlotDraft('2026-12-10');
    expect(isSlotReady(d)).toBe(true);
    expect(isSlotReady({ ...d, date: '' })).toBe(false);
    expect(isSlotReady({ ...d, start: '' })).toBe(false);
    expect(isSlotReady({ ...d, hours: 0 })).toBe(false);
    expect(isSlotReady({ ...d, hours: 25 })).toBe(false);
  });

  it('mudar o início acerta o turno, mesmo um pouco antes das 07h/19h', () => {
    const d = initialSlotDraft('2026-12-10');
    expect(withStart(d, '18:30')).toMatchObject({ start: '18:30', period: 'night' });
    expect(withStart({ ...d, period: 'night' }, '06:30')).toMatchObject({ start: '06:30', period: 'day' });
    expect(withStart({ ...d, period: 'night' }, '')).toMatchObject({ start: '', period: 'night' });
  });

  it('corpo da chamada', () => {
    const d = { date: '2026-12-10', period: 'night' as const, start: '19:30', hours: 6 };
    expect(slotPayload(d)).toEqual({ date: '2026-12-10', period: 'night', startTime: '19:30', hours: 6 });
  });
});
