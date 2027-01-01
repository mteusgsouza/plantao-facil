import { spDay } from './dates';
import { signedClient } from './session';

export interface PersonalScheduleInput {
  name: string;
  color: string;
  /** `HH:mm`. */
  startTime: string;
}

/** Escala pessoal 12x36 que começa amanhã, criada pela mesma RPC do app. Devolve o id da escala. */
export async function createPersonalSchedule(
  email: string,
  { name, color, startTime }: PersonalScheduleInput,
): Promise<string> {
  const client = await signedClient(email);
  const { data, error } = await client.rpc('create_personal_schedule', {
    p_name: name,
    p_color: color,
    p_pattern: {
      kind: 'cycle',
      startTime,
      anchorStart: new Date(`${spDay(1)}T${startTime}:00-03:00`).toISOString(),
      dutyHours: 12,
      cycleHours: 48,
      label: '12x36',
    },
  });
  if (error) throw error;
  return (data as { groupId: string }).groupId;
}
