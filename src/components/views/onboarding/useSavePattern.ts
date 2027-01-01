'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { managersOfGroup } from '@/lib/mock/requestSelectors';
import { useMockStore } from '@/lib/mock/store';
import type { Group, PatternDraft, SchedulePattern } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import type { PersonalWizard } from './usePersonalWizard';
import { savedToast } from './wizardMode';

/** Só os campos de `PatternDraft` (é o que o pedido de entrada guarda no banco). */
const patternDraftOf = (p: SchedulePattern): PatternDraft => ({
  kind: p.kind,
  parity: p.parity,
  weekdays: p.weekdays,
  startTime: p.startTime,
  anchorStart: p.anchorStart,
  dutyHours: p.dutyHours,
  cycleHours: p.cycleHours,
  label: p.label,
});

export interface SavePatternInput {
  group: Group | undefined;
  finalPattern: SchedulePattern | null;
  join: boolean;
  inviteCode: string | null;
  fromOnboarding: boolean;
  personal: PersonalWizard;
}

/** Salva a escala do assistente: pedido/aplicação direta no grupo, ou escala pessoal (cria ou muda, sem gerente). */
export function useSavePattern(i: SavePatternInput) {
  const store = useMockStore();
  const router = useRouter();
  const { busy: saving, run } = useBusy();
  const { group, finalPattern, join, inviteCode, personal } = i;

  const savePersonal = async (pattern: PatternDraft, label: string) => {
    const r =
      personal.isNew || !group
        ? await store.createPersonalSchedule({ name: personal.name, pattern })
        : await store.savePersonalSchedule(group.id, pattern).then((x) => ({ ...x, groupId: group.id }));
    const error = 'error' in r ? r.error : undefined;
    if (error || !r.groupId) return void toast.error(error ?? 'Não foi possível salvar a escala.');
    const { title, description } = savedToast({ direct: true, personal: true, join: false, label, groupName: '' });
    toast.success(title, { description });
    // `replace`: voltar não reabre o assistente já salvo (salvar de novo criaria outra escala).
    router.replace(i.fromOnboarding ? '/calendario' : '/escala');
  };

  const saveTeam = async (grp: Group, pattern: PatternDraft, label: string) => {
    const { id, applied, error } = await store.requestPattern({
      groupId: grp.id,
      kind: join ? 'join' : 'change',
      inviteCode: join && grp.remote ? (inviteCode ?? undefined) : undefined,
      pattern,
    });
    if (error) return void toast.error(error);
    if (!id) return;
    store.setActiveGroupId(grp.id);
    const { title, description } = savedToast({
      direct: applied,
      join,
      label,
      groupName: grp.name,
      managerName: managersOfGroup(store.state, grp.id)[0]?.name,
    });
    toast.success(title, { description });
    router.replace(join ? '/calendario' : '/escala');
  };

  const save = () => {
    if (!group || !finalPattern) return;
    const pattern = patternDraftOf(finalPattern);
    void run(() =>
      personal.active ? savePersonal(pattern, finalPattern.label) : saveTeam(group, pattern, finalPattern.label),
    );
  };
  return { saving, save };
}
