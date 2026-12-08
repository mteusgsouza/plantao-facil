import { describe, expect, it } from 'vitest';
import {
  ADD_SCHEDULE_OPTIONS,
  createdGroupHref,
  joinScheduleHref,
  MANY_SCHEDULES_NOTE,
  PERSONAL_SCHEDULE_HREF,
} from './addSchedule';

describe('addSchedule', () => {
  it('três opções, na ordem pessoal, entrar, criar', () => {
    expect(ADD_SCHEDULE_OPTIONS.map((o) => o.id)).toEqual(['personal', 'join', 'create']);
    expect(ADD_SCHEDULE_OPTIONS[0]!.title).toBe('Escala pessoal');
    expect(MANY_SCHEDULES_NOTE).toContain('várias escalas');
  });
  it('destinos do assistente', () => {
    expect(PERSONAL_SCHEDULE_HREF).toBe('/escala/nova?personal=new');
    expect(joinScheduleHref('g1', 'UTI 4821/x')).toBe('/escala/nova?join=1&group=g1&code=UTI%204821%2Fx');
    expect(createdGroupHref('g2', true)).toBe('/escala/nova?group=g2');
    expect(createdGroupHref('g2', false)).toBe('/gerente/membros');
  });
});
