import { describe, expect, it, vi } from 'vitest';

vi.mock('../supabase/client', () => ({ supabaseBrowser: () => ({}) }));

import { groupPatchToRow } from './api';

describe('groupPatchToRow', () => {
  it('converte camelCase para colunas permitidas', () => {
    expect(
      groupPatchToRow({
        name: 'X',
        color: 'rose',
        dayStart: '08:00',
        nightStart: '20:00',
        minStaffDay: 2,
        minStaffNight: 0,
        minRestHours: 11,
        minChangeNoticeHours: 24,
      }),
    ).toEqual({
      name: 'X',
      color: 'rose',
      day_start: '08:00',
      night_start: '20:00',
      min_staff_day: 2,
      min_staff_night: 0,
      min_rest_hours: 11,
      min_change_notice_hours: 24,
    });
  });
  it('ignora campos indefinidos e não permitidos', () => {
    expect(groupPatchToRow({ name: 'Y', minStaffDay: undefined, inviteCode: 'A-1' } as never)).toEqual({ name: 'Y' });
  });
});
