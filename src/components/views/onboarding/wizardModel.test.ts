import { describe, expect, it } from 'vitest';
import { nextShiftOptions } from '@/lib/schedule/nextShift';
import { shiftWindow } from '@/lib/schedule/startPresets';
import type { Group, SchedulePattern } from '@/lib/types';
import { resolveCycle } from './scale';
import { isTodayOver, perMonthText, resolveShift, stepTitle } from './wizardModel';

const group = { id: 'g', dayStart: '07:00', nightStart: '19:00' } as Group;
const cycle = (type: '12x36' | '24x72') => resolveCycle({ type, customWork: 12, customRest: 36 });

describe('resolveShift (passo Turno)', () => {
  it('12x36 noturno salva 12h: 19h–07h (o caminho de salvar não dobra a duração)', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:00', otherDuration: 12, cycle: cycle('12x36') });
    expect(r).toMatchObject({
      startTime: '19:00',
      dutyHours: 12,
      shiftValid: true,
      shiftText: 'Noturno · das 19h às 07h do dia seguinte',
    });
  });

  it('24x72 noturno dura 24h (19h às 19h do dia seguinte): é o caso do print (plantões a cada 4 dias)', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:00', otherDuration: 12, cycle: cycle('24x72') });
    expect(r).toMatchObject({ dutyHours: 24, shiftText: '24h, das 19h às 19h do dia seguinte' });
  });

  it('Diurno/Noturno aceitam horário ajustado (ex.: 19h30) sem virar "Outro horário"', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:30', otherDuration: 12, cycle: cycle('12x36') });
    expect(r).toMatchObject({
      startTime: '19:30',
      dutyHours: 12,
      shiftText: 'Noturno · das 19h30 às 07h30 do dia seguinte',
    });
  });

  it('sem horário digitado, Diurno/Noturno usam o início do grupo', () => {
    const r = resolveShift({ group, startKind: 'day', otherTime: '', otherDuration: 12, cycle: null });
    expect(r).toMatchObject({ startTime: '07:00', dutyHours: 12, shiftText: 'Diurno · das 07h às 19h' });
  });
});

describe('enganos do passo Turno', () => {
  const base = { group, otherDuration: 12, cycle: cycle('12x36') };
  it('o turno da revisão vem do horário, nunca do cartão marcado (Noturno com 06:30 é diurno)', () => {
    const r = resolveShift({ ...base, startKind: 'night', otherTime: '06:30' });
    expect(r.shiftText).toBe('Diurno · das 06h30 às 18h30');
  });

  it('12x48 diz que o horário alterna, em vez de só "Diurno"', () => {
    const c = resolveCycle({ type: 'custom', customWork: 12, customRest: 48 });
    const r = resolveShift({ ...base, startKind: 'day', otherTime: '07:00', cycle: c });
    expect(r.shiftText).toBe('das 07h às 19h e depois das 19h às 07h do dia seguinte, alternando');
  });
});

describe('próximo plantão no 12x36 (P-03)', () => {
  const options = (hour: number) =>
    nextShiftOptions({ cycleHours: 48, dutyHours: 12, startTime: '07:00', now: new Date(2027, 0, 1, hour) });
  it('com o plantão de hoje encerrado, não pergunta "hoje ou amanhã?"', () => {
    const now = new Date(2027, 0, 1, 20);
    expect(isTodayOver(options(20), now)).toBe(true);
    expect(stepTitle('adjust', '12x36', true)).toBe('Quando é seu próximo plantão?');
    expect(options(20).map((o) => o.shortLabel)).toEqual(['amanhã', 'depois de amanhã']);
  });
  it('antes do início ou em andamento, pergunta', () => {
    expect(isTodayOver(options(5), new Date(2027, 0, 1, 5))).toBe(false);
    expect(isTodayOver(options(10), new Date(2027, 0, 1, 10))).toBe(false);
    expect(isTodayOver([], new Date())).toBe(false);
    expect(stepTitle('adjust', '12x36')).toBe('Você trabalha hoje ou amanhã?');
  });
});

describe('perMonthText', () => {
  it('diz quantos plantões e horas por mês', () => {
    const p = { kind: 'cycle', cycleHours: 48 } as SchedulePattern;
    expect(perMonthText(p, 0, 12)).toBe('Cerca de 15 plantões por mês (180 h)');
    expect(perMonthText(null, 0, 12)).toBe('');
  });
});

describe('shiftWindow (cartões Diurno/Noturno)', () => {
  it('mostra o fim real do plantão, não o início do outro turno', () => {
    expect(shiftWindow('19:00', 12)).toBe('19h–07h');
    expect(shiftWindow('19:00', 24)).toBe('24h desde 19h');
    expect(shiftWindow('07:30', 12)).toBe('07h30–19h30');
  });
});
