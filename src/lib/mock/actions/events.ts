import type { MockState, PersonalEvent } from '../../types';
import { CURRENT_USER_ID } from '../emptyState';

export interface AddPersonalEventInput {
  title: string;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  note?: string;
  source?: 'manual' | 'google';
}
export function addPersonalEvent(s: MockState, id: string, input: AddPersonalEventInput): MockState {
  const ev: PersonalEvent = {
    id,
    userId: CURRENT_USER_ID,
    title: input.title,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    allDay: input.allDay ?? false,
    source: input.source ?? 'manual',
    ...(input.note ? { note: input.note } : {}),
  };
  return { ...s, personalEvents: [...s.personalEvents, ev] };
}
export const removePersonalEvent = (s: MockState, id: string): MockState => ({
  ...s,
  personalEvents: s.personalEvents.filter((e) => e.id !== id),
});
