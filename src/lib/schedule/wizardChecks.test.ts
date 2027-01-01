import { describe, expect, it } from 'vitest';
import { cycleStartTimes, scheduleWindow } from './dutyWindow';
import { customScaleIssue, sameNameSchedule, startTimeFix } from './wizardChecks';

const starts = { dayStart: '07:00', nightStart: '19:00' };

describe('startTimeFix (turno marcado x horário digitado)', () => {
  it('sugere 12h adiante quando o horário é do outro turno', () => {
    expect(startTimeFix('night', '06:30', starts)).toBe('18:30');
    expect(startTimeFix('night', '07:00', starts)).toBe('19:00');
    expect(startTimeFix('day', '18:30', starts)).toBe('06:30');
  });
  it('fica quieto quando combina ou o campo está vazio', () => {
    expect(startTimeFix('night', '18:30', starts)).toBeUndefined();
    expect(startTimeFix('day', '06:30', starts)).toBeUndefined();
    expect(startTimeFix('day', '', starts)).toBeUndefined();
  });
});

describe('customScaleIssue (horas de plantão x folga)', () => {
  it('5x2 e 6x1 são dias, não horas', () => {
    expect(customScaleIssue(5, 2)).toMatchObject({ looksLikeDays: true });
    expect(customScaleIssue(6, 1)?.message).toContain('6 h de plantão e só 1 h de folga');
  });
  it('folga vazia, plantão vazio ou fora do limite dizem o que falta', () => {
    expect(customScaleIssue(12, 0)?.message).toContain('folga');
    expect(customScaleIssue(0, 36)?.message).toContain('dura o plantão');
    expect(customScaleIssue(49, 36)?.message).toContain('48 horas');
    expect(customScaleIssue(12, 470)?.message).toContain('20 dias');
  });
  it('escalas reais passam', () => {
    for (const [w, r] of [
      [12, 36],
      [12, 48],
      [24, 72],
      [12, 12],
      [6, 18],
    ] as const)
      expect(customScaleIssue(w, r)).toBeUndefined();
  });
});

describe('cycleStartTimes / scheduleWindow', () => {
  it('ciclo de dias inteiros tem um horário só', () => {
    expect(cycleStartTimes('07:00', 48)).toEqual(['07:00']);
    expect(scheduleWindow('07:00', 12, 48)).toBe('das 07h às 19h');
  });
  it('12x48 alterna dia e noite; 24x30 muda a cada plantão', () => {
    expect(cycleStartTimes('07:00', 60)).toEqual(['07:00', '19:00']);
    expect(cycleStartTimes('07:00', 54)).toEqual(['07:00', '13:00', '19:00', '01:00']);
    expect(scheduleWindow('07:00', 24, 54)).toBe('24h, e o início muda a cada plantão (07h, 13h, 19h…)');
  });
});

describe('sameNameSchedule', () => {
  const list = [{ name: 'Felício Rocho' }, { name: 'MOV' }];
  it('acha o nome repetido sem ligar para acento, maiúscula ou espaço', () => {
    expect(sameNameSchedule(list, ' felicio  rocho ')).toBe(list[0]);
    expect(sameNameSchedule(list, 'Mov')).toBe(list[1]);
  });
  it('nome novo ou vazio não avisa', () => {
    expect(sameNameSchedule(list, 'Clínica')).toBeUndefined();
    expect(sameNameSchedule(list, '  ')).toBeUndefined();
  });
});
