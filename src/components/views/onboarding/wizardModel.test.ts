import { describe, expect, it } from 'vitest';
import { shiftWindow } from '@/lib/schedule/startPresets';
import type { Group } from '@/lib/types';
import { resolveCycle } from './scale';
import { resolveShift } from './wizardModel';

const group = { id: 'g', dayStart: '07:00', nightStart: '19:00' } as Group;
const cycle = (type: '12x36' | '24x72') => resolveCycle({ type, customWork: 12, customRest: 36 });

describe('resolveShift (passo Turno)', () => {
  it('12x36 noturno salva 12h: 19h–07h (o caminho de salvar não dobra a duração)', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:00', otherDuration: 12, cycle: cycle('12x36') });
    expect(r).toMatchObject({ startTime: '19:00', dutyHours: 12, shiftValid: true, shiftText: 'Noturno 19h–07h' });
  });

  it('24x72 noturno é 19h–19h, 24h: é o caso do print (plantões a cada 4 dias)', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:00', otherDuration: 12, cycle: cycle('24x72') });
    expect(r).toMatchObject({ dutyHours: 24, shiftText: 'Noturno 19h–19h' });
  });

  it('Diurno/Noturno aceitam horário ajustado (ex.: 19h30) sem virar "Outro horário"', () => {
    const r = resolveShift({ group, startKind: 'night', otherTime: '19:30', otherDuration: 12, cycle: cycle('12x36') });
    expect(r).toMatchObject({ startTime: '19:30', dutyHours: 12, shiftText: 'Noturno 19h30–07h30' });
  });

  it('sem horário digitado, Diurno/Noturno usam o início do grupo', () => {
    const r = resolveShift({ group, startKind: 'day', otherTime: '', otherDuration: 12, cycle: null });
    expect(r).toMatchObject({ startTime: '07:00', dutyHours: 12, shiftText: 'Diurno 07h–19h' });
  });
});

describe('shiftWindow (cartões Diurno/Noturno)', () => {
  it('mostra o fim real do plantão, não o início do outro turno', () => {
    expect(shiftWindow('19:00', 12)).toBe('19h–07h');
    expect(shiftWindow('19:00', 24)).toBe('19h–19h');
    expect(shiftWindow('07:30', 12)).toBe('07h30–19h30');
  });
});
