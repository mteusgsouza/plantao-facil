import type { MockState, NotificationPrefs } from '../types';

/** Id do usuário logado dentro do estado local (o uuid do Auth vira este id; ver `groups/ids.ts`). */
export const CURRENT_USER_ID = 'u1';

export const defaultPrefs: NotificationPrefs = {
  quietStart: '22:00',
  quietEnd: '07:00',
  dayShiftReminder: 'eve_20h',
  nightShiftReminder: 'same_day_15h',
  allowUrgent: true,
  postNightSilence: true,
};

/**
 * Estado inicial do app: só a pessoa logada, sem nome nem e-mail (vêm do perfil real), e nada mais. Grupos, pessoas,
 * escalas e pedidos entram do Supabase (`mergeRemote`); não há dado fictício.
 */
export function createEmptyState(): MockState {
  return {
    users: [{ id: CURRENT_USER_ID, name: '', email: '', quietStart: '22:00', quietEnd: '06:00' }],
    groups: [],
    members: [],
    patterns: [],
    shifts: [],
    swaps: [],
    absences: [],
    personalEvents: [],
    extras: [],
    leaves: [],
    extraOffers: [],
    patternRequests: [],
    contacts: [],
    vacations: [],
    personalSwaps: [],
    notifications: [],
    prefs: structuredClone(defaultPrefs),
  };
}
