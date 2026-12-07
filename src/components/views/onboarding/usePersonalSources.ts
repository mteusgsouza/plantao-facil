'use client';

import { personalOverview } from '@/lib/mock/scheduleSelectors';
import { useMockStore } from '@/lib/mock/store';
import type { Group } from '@/lib/types';
import { draftFromPattern } from './draftFromPattern';
import type { WizardSelection } from './useWizardSelection';

export interface PersonalSource {
  groupId: string;
  name: string;
  label: string;
}

/**
 * Escalas pessoais ativas que podem preencher o assistente de um grupo de equipe ("Usar minha escala pessoal", P-09).
 * Vazio no modo pessoal e enquanto não há grupo escolhido.
 */
export function usePersonalSources(sel: WizardSelection, group: Group | undefined, personalMode: boolean) {
  const { state, currentUserId, now } = useMockStore();
  const rows =
    personalMode || !group || group.personal ? [] : personalOverview(state, currentUserId).filter((r) => !!r.pattern);
  const sources: PersonalSource[] = rows.map((r) => ({
    groupId: r.group.id,
    name: r.group.name,
    label: r.pattern!.label,
  }));
  const applyPersonal = (groupId: string) => {
    const pattern = rows.find((r) => r.group.id === groupId)?.pattern;
    if (!pattern || !group) return;
    const draft = draftFromPattern(pattern, group, now);
    sel.applyDraft(draft, pattern.kind === 'cycle' && !draft.nextAnchor ? 'adjust' : 'review');
  };
  return { sources, applyPersonal };
}
