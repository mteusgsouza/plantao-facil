'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { findGroupByInvite } from '@/lib/invite';
import { withProfile } from '@/lib/auth/profile';
import { updateMyProfile, useAuthProfile } from '@/lib/auth/useAuthProfile';
import { membersOfGroup, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';

export const ONBOARDING_STEPS = ['Você', 'Grupo', 'Permissões', 'Escala'];

export interface GroupForm {
  mode: 'join' | 'create';
  code: string;
  name: string;
  dayStart: string;
  nightStart: string;
  minDay: number;
  minNight: number;
}

const INITIAL_GROUP: GroupForm = {
  mode: 'join',
  code: '',
  name: '',
  dayStart: '07:00',
  nightStart: '19:00',
  minDay: 3,
  minNight: 2,
};

const isGroupReady = (f: GroupForm, found: boolean) => (f.mode === 'join' ? found : f.name.trim().length > 0);

/** Estado do onboarding (4 passos) e dados de exemplo do grupo que a pessoa "encontra" pelo convite. */
export function useOnboarding() {
  const { state, hydrated, currentUserId, createGroup } = useMockStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [form, setForm] = useState<GroupForm>(INITIAL_GROUP);
  const [notif, setNotif] = useState(true);
  const [gcal, setGcal] = useState(false);
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null);

  const { profile } = useAuthProfile();
  // Nome, e-mail e foto do Google (perfil real); o grupo de exemplo ainda vem do mock.
  const me = withProfile(userById(state, currentUserId), profile);
  const found = findGroupByInvite(state.groups, form.code);
  const foundMembers = found ? membersOfGroup(state, found.id) : [];
  const manager = foundMembers.find((m) => m.role === 'manager')?.user;

  const advance = () => setStep((s) => Math.min(ONBOARDING_STEPS.length - 1, s + 1));
  /** No passo 1, grava no perfil o nome que a pessoa confirmou (se mudou). */
  const next = () => {
    const typed = name?.trim();
    if (step === 0 && profile && typed && typed !== profile.full_name)
      void updateMyProfile(profile.id, { full_name: typed });
    advance();
  };

  return {
    hydrated,
    step,
    me,
    shownName: name ?? me?.name ?? '',
    setName,
    form,
    patchForm: (patch: Partial<GroupForm>) => setForm((f) => ({ ...f, ...patch })),
    groupReady: isGroupReady(form, !!found),
    invite: found
      ? { groupId: found.id, groupName: found.name, members: foundMembers.length, manager: manager?.name ?? '—' }
      : null,
    createdGroupId,
    notif,
    setNotif,
    gcal,
    setGcal,
    next,
    back: () => setStep((s) => Math.max(0, s - 1)),
    /** Saindo do onboarding: marca o perfil para os próximos logins irem direto ao calendário. */
    finish: () => {
      if (profile && !profile.onboarded_at)
        void updateMyProfile(profile.id, { onboarded_at: new Date().toISOString() });
    },
    confirmGroup: () => {
      if (form.mode === 'create') {
        const id = createGroup({
          name: form.name,
          dayStart: form.dayStart,
          nightStart: form.nightStart,
          minStaffDay: form.minDay,
          minStaffNight: form.minNight,
        });
        if (!id) return;
        setCreatedGroupId(id);
        toast.success(`Grupo "${form.name.trim()}" criado`);
      }
      advance();
    },
  };
}

export type Onboarding = ReturnType<typeof useOnboarding>;
