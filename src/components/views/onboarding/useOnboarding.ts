'use client';

import { useState } from 'react';
import { toast } from 'sonner';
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

const isGroupReady = (f: GroupForm) => (f.mode === 'join' ? f.code.trim().length > 0 : f.name.trim().length > 0);

/** Estado do onboarding (4 passos) e dados de exemplo do grupo que a pessoa "encontra" pelo convite. */
export function useOnboarding() {
  const { state, hydrated, currentUserId } = useMockStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [form, setForm] = useState<GroupForm>(INITIAL_GROUP);
  const [notif, setNotif] = useState(true);
  const [gcal, setGcal] = useState(false);

  const me = userById(state, currentUserId);
  const uti = state.groups[0];
  const utiMembers = uti ? membersOfGroup(state, uti.id) : [];
  const manager = utiMembers.find((m) => m.role === 'manager')?.user;

  const next = () => setStep((s) => Math.min(ONBOARDING_STEPS.length - 1, s + 1));

  return {
    hydrated,
    step,
    me,
    shownName: name ?? me?.name ?? '',
    setName,
    form,
    patchForm: (patch: Partial<GroupForm>) => setForm((f) => ({ ...f, ...patch })),
    groupReady: isGroupReady(form),
    invite: {
      groupName: uti?.name ?? 'UTI Adulto',
      members: utiMembers.length || 8,
      manager: manager?.name ?? 'Carla Souza',
    },
    notif,
    setNotif,
    gcal,
    setGcal,
    next,
    back: () => setStep((s) => Math.max(0, s - 1)),
    confirmGroup: () => {
      const created = `Grupo "${form.name.trim()}" criado`;
      toast.success(form.mode === 'join' ? `Você entrou em ${uti?.name ?? 'UTI Adulto'}` : created);
      next();
    },
  };
}

export type Onboarding = ReturnType<typeof useOnboarding>;
