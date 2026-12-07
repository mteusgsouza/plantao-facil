import { addDays } from 'date-fns';
import { personalGroupsForUser, shiftsForUser } from '../mock/selectors';
import type { Group, MockState, Shift } from '../types';

const WORKING = new Set(['scheduled', 'swapped']);
const DAYS_AHEAD = 60;

/** Uma escala pessoal cujos próximos plantões batem com plantões de grupos de equipe (P-09, aviso ao entrar num grupo). */
export interface PersonalOverlap {
  group: Group;
  /** Quantos plantões pessoais dos próximos 60 dias batem com plantão de grupo de equipe. */
  count: number;
  /** Nomes dos grupos de equipe com quem bate (sem repetir, em ordem alfabética). */
  teamNames: string[];
}

const touches = (a: Shift, b: Shift) => a.startsAt < b.endsAt && a.endsAt > b.startsAt;

/**
 * Escalas pessoais da pessoa que têm plantões futuros (60 dias) no mesmo horário de plantões de grupos de equipe.
 * Quase sempre é a mesma escala cadastrada duas vezes: o app oferece encerrar a pessoal, nada é feito sozinho. A
 * sobreposição real continua bloqueando trocas e extras no banco (P-05).
 */
export function personalOverlaps(state: MockState, userId: string, now: Date): PersonalOverlap[] {
  const mine = shiftsForUser(state, userId, { from: now, to: addDays(now, DAYS_AHEAD) }).filter(
    (s) => WORKING.has(s.status) && s.kind === 'regular',
  );
  const isPersonal = (s: Shift) => !!state.groups.find((g) => g.id === s.groupId)?.personal;
  const team = mine.filter((s) => !isPersonal(s));
  if (!team.length) return [];
  return personalGroupsForUser(state, userId).flatMap((group) => {
    const hits = mine
      .filter((s) => s.groupId === group.id)
      .flatMap((s) => {
        const near = team.filter((t) => touches(s, t));
        return near.length ? [near] : [];
      });
    if (!hits.length) return [];
    const names = new Set(hits.flat().map((t) => state.groups.find((g) => g.id === t.groupId)?.name ?? ''));
    return [{ group, count: hits.length, teamNames: [...names].filter(Boolean).sort((a, b) => a.localeCompare(b)) }];
  });
}
