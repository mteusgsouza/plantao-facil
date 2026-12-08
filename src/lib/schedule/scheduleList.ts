import { personalOverview, scheduleOverview } from '../mock/scheduleSelectors';
import type { GroupColor, MockState } from '../types';
import { patternSummary } from './patternSummary';

export type ScheduleListStatus = 'active' | 'empty' | 'pending' | 'manager-only';

/** Uma escala da pessoa, de grupo de equipe ou pessoal (P-09), pronta para a lista "Minhas escalas". */
export interface ScheduleListItem {
  /** Id do grupo (de equipe ou o grupo oculto da escala pessoal). */
  id: string;
  kind: 'team' | 'personal';
  name: string;
  color: GroupColor;
  /** Regra atual ("12x36 · 07h–19h") ou o motivo de não haver ("Sem escala cadastrada", "Aguardando aprovação"). */
  summary: string;
  status: ScheduleListStatus;
  /** Há um pedido de mudança aguardando o gerente (a escala atual continua valendo). */
  changePending: boolean;
  /** Selo da escala pessoal; ausente nos grupos. */
  badge?: string;
}

export const PERSONAL_BADGE = 'Escala pessoal · só você vê';
const NONE = 'Sem escala cadastrada';

/** Todas as escalas da pessoa numa lista só: primeiro as dos grupos de equipe, depois as pessoais. */
export function buildScheduleList(state: MockState, userId: string): ScheduleListItem[] {
  const team = scheduleOverview(state, userId).map((row): ScheduleListItem => {
    const { group, pattern, request, onDuty } = row;
    const base = { id: group.id, kind: 'team' as const, name: group.name, color: group.color };
    if (!onDuty) return { ...base, summary: 'Só gerência (sem plantão)', status: 'manager-only', changePending: false };
    if (pattern) {
      return { ...base, summary: patternSummary(pattern), status: 'active', changePending: !!request };
    }
    if (request) return { ...base, summary: 'Aguardando aprovação', status: 'pending', changePending: true };
    return { ...base, summary: NONE, status: 'empty', changePending: false };
  });
  const personal = personalOverview(state, userId).map(({ group, pattern }): ScheduleListItem => ({
    id: group.id,
    kind: 'personal',
    name: group.name,
    color: group.color,
    summary: pattern ? patternSummary(pattern) : NONE,
    status: pattern ? 'active' : 'empty',
    changePending: false,
    badge: PERSONAL_BADGE,
  }));
  return [...team, ...personal];
}

/** Âncora do cartão da escala em `/escala` (a lista em Mais leva direto a ele). */
export const scheduleAnchor = (groupId: string) => `escala-${groupId}`;
