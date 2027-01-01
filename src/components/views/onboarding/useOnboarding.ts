'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useSearchParams } from 'next/navigation';
import { withProfile, type Profile } from '@/lib/auth/profile';
import { updateMyProfile, useAuthProfile } from '@/lib/auth/useAuthProfile';
import { nowIso } from '@/lib/clock';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import { useInviteLookup } from './useInviteLookup';

export const ONBOARDING_STEPS = ['Você', 'Grupo', 'Permissões', 'Escala'];
const GROUP_STEP = 1;

/** Como a pessoa começa: entra num grupo, cria um grupo ou cadastra só a escala dela (P-09, sem grupo). */
export type OnboardingMode = 'join' | 'create' | 'personal';

export interface GroupForm {
  mode: OnboardingMode;
  code: string;
  name: string;
  dayStart: string;
  nightStart: string;
  minDay: number;
  minNight: number;
  /** Criando: o criador também faz plantão? (G-09; padrão: não, só gerencia). */
  onDuty: boolean;
}

export const INITIAL_GROUP: GroupForm = {
  mode: 'join',
  code: '',
  name: '',
  dayStart: '07:00',
  nightStart: '19:00',
  minDay: 3,
  minNight: 2,
  onDuty: false,
};

/** A foto só vem do Google: com ela, o nome salvo veio de lá. */
const nameSource = (profile: Profile | null): 'none' | 'google' | 'saved' =>
  !profile?.full_name?.trim() ? 'none' : profile.avatar_url ? 'google' : 'saved';

const isGroupReady = (f: GroupForm, found: boolean) =>
  f.mode === 'personal' ? true : f.mode === 'join' ? found : f.name.trim().length > 0;

/** Estado do onboarding (4 passos) e o grupo que a pessoa encontra pelo convite (`?code=` já vem preenchido). */
export function useOnboarding() {
  const { state, hydrated, currentUserId, createGroup, refreshRemote } = useMockStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const params = useSearchParams();
  const [form, setForm] = useState<GroupForm>(() => ({ ...INITIAL_GROUP, code: params.get('code') ?? '' }));
  const { busy: creating, run } = useBusy();
  const { busy: savingName, run: runSave } = useBusy();
  const [notif, setNotif] = useState(true);
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null);

  const { profile, loading: loadingProfile } = useAuthProfile();
  // Nome, e-mail e foto do perfil real.
  const me = withProfile(userById(state, currentUserId), profile);
  const lookup = useInviteLookup(form.code);

  const advance = () => setStep((s) => Math.min(ONBOARDING_STEPS.length - 1, s + 1));
  // Link de convite (`?code=`, G-08) com grupo achado: o passo do grupo é pulado (já é "entrar neste grupo").
  const invited = !!params.get('code') && form.mode === 'join' && lookup.status === 'found';
  const leaveProfileStep = () => (invited ? setStep(GROUP_STEP + 1) : advance());
  /** No passo 1, grava no perfil o nome que a pessoa confirmou (se mudou); só segue se gravou. */
  const next = () => {
    if (step !== 0) return advance();
    const typed = name?.trim();
    if (!profile || !typed || typed === profile.full_name) return leaveProfileStep();
    void runSave(async () => {
      const saved = await updateMyProfile(profile.id, { full_name: typed });
      if (!saved.ok) {
        toast.error('Não foi possível salvar seu nome. Tente de novo.');
        return;
      }
      void refreshRemote();
      leaveProfileStep();
    });
  };

  return {
    // Espera o perfil para o campo do nome não aparecer vazio e se preencher sozinho.
    hydrated: hydrated && !loadingProfile,
    step,
    me,
    nameSource: nameSource(profile),
    savingName,
    shownName: name ?? me?.name ?? '',
    setName,
    form,
    patchForm: (patch: Partial<GroupForm>) => setForm((f) => ({ ...f, ...patch })),
    groupReady: isGroupReady(form, lookup.status === 'found'),
    invite: lookup.invite,
    inviteStatus: lookup.status,
    inviteError: lookup.error,
    creating,
    createdGroupId,
    /** Criou o grupo só para gerenciar: sem Google Agenda nem cadastro de escala. */
    managerOnly: form.mode === 'create' && !form.onDuty,
    notif,
    setNotif,
    next,
    /** Convidado por link: o grupo já está escolhido (o passo do grupo é pulado). */
    invited,
    back: () => setStep((s) => (invited && s === GROUP_STEP + 1 ? 0 : Math.max(0, s - 1))),
    /** Saindo do onboarding: marca o perfil para os próximos logins irem direto ao calendário. */
    finish: () => {
      if (profile && !profile.onboarded_at) void updateMyProfile(profile.id, { onboarded_at: nowIso() });
    },
    confirmGroup: () => {
      if (form.mode !== 'create') return advance(); // entrar e "só minha escala" não criam nada aqui
      void run(async () => {
        try {
          const id = await createGroup({
            name: form.name,
            dayStart: form.dayStart,
            nightStart: form.nightStart,
            minStaffDay: form.minDay,
            minStaffNight: form.minNight,
            onDuty: form.onDuty,
          });
          if (!id) return;
          setCreatedGroupId(id);
          toast.success(`Grupo "${form.name.trim()}" criado`);
          advance();
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Não foi possível criar o grupo.');
        }
      });
    },
  };
}

export type Onboarding = ReturnType<typeof useOnboarding>;
