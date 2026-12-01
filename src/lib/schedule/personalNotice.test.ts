import { describe, expect, it } from 'vitest';
import { personalConflictMessage, personalEventLabel } from './personalNotice';
import type { PersonalEvent } from '../types';

const ev = (over: Partial<PersonalEvent> = {}): PersonalEvent => ({
  id: 'e',
  userId: 'u1',
  title: 'Consulta',
  startsAt: new Date(2026, 11, 3, 14).toISOString(),
  endsAt: new Date(2026, 11, 3, 15).toISOString(),
  allDay: false,
  source: 'manual',
  ...over,
});

describe('personalNotice', () => {
  it('rotula o evento com dia e horário', () => {
    expect(personalEventLabel(ev())).toBe('Consulta · qui 14h–15h');
    expect(personalEventLabel(ev({ title: 'Viagem', allDay: true }))).toBe('Viagem · qui, dia todo');
  });
  it('monta o aviso no singular e no plural', () => {
    expect(personalConflictMessage([ev()])).toBe(
      'Você tem um compromisso pessoal nesse horário: Consulta · qui 14h–15h. Pode aceitar mesmo assim.',
    );
    expect(personalConflictMessage([ev(), ev({ title: 'Dentista' })], 'confirmar')).toContain(
      'compromissos pessoais nesse horário: Consulta · qui 14h–15h; Dentista · qui 14h–15h. Pode confirmar mesmo assim.',
    );
  });
  it('vazio sem conflito', () => {
    expect(personalConflictMessage(undefined)).toBe('');
    expect(personalConflictMessage([])).toBe('');
  });
});
