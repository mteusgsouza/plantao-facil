'use client';

import { useMemo, useState } from 'react';
import { nextColor } from '@/lib/mock/actions/groups';
import { personalGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { sameNameSchedule } from '@/lib/schedule/wizardChecks';
import type { Group } from '@/lib/types';

/** Id do grupo provisório só para a prévia (a escala pessoal ainda não existe no banco). */
export const PERSONAL_DRAFT_ID = 'personal-draft';

/**
 * Assistente em modo escala pessoal (P-09): `?personal=new` cadastra uma escala nova (pede o nome) e
 * `?personal=<id do grupo pessoal>` muda a de uma que já existe. A prévia usa o grupo pessoal ou um rascunho com os
 * turnos padrão (07h/19h); nada é gravado até salvar.
 */
export function usePersonalWizard(param: string | null) {
  const { state, currentUserId, remoteReady } = useMockStore();
  const [name, setName] = useState('');
  const isNew = param === 'new';
  const existing = useMemo(
    () => (param && !isNew ? personalGroupsForUser(state, currentUserId).find((g) => g.id === param) : undefined),
    [param, isNew, state, currentUserId],
  );
  const color = useMemo(() => nextColor(state), [state]);
  const draft = useMemo<Group | undefined>(
    () =>
      isNew
        ? {
            id: PERSONAL_DRAFT_ID,
            personal: true,
            color,
            name: name.trim() || 'Minha escala',
            timezone: 'America/Sao_Paulo',
            dayStart: '07:00',
            nightStart: '19:00',
            minStaffDay: 0,
            minStaffNight: 0,
            minRestHours: 0,
            minChangeNoticeHours: 0,
          }
        : undefined,
    [isNew, name, color],
  );
  const group = existing ?? draft;
  return {
    /** O link pede uma escala pessoal (nova ou existente). */
    active: !!param,
    isNew,
    group,
    name,
    setName,
    nameOk: !isNew || name.trim().length > 0,
    /** Nome repetido numa escala nova: talvez a pessoa queira corrigir a que já existe. */
    sameName: isNew ? sameNameSchedule(personalGroupsForUser(state, currentUserId), name) : undefined,
    /** Mudar uma escala pessoal que não existe (apagada ou de outra conta), já com o banco carregado. */
    missing: !!param && !isNew && !existing && remoteReady,
  };
}

export type PersonalWizard = ReturnType<typeof usePersonalWizard>;
