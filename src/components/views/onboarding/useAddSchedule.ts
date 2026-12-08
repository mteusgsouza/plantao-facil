'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useMockStore } from '@/lib/mock/store';
import {
  createdGroupHref,
  joinScheduleHref,
  PERSONAL_SCHEDULE_HREF,
  type AddScheduleChoice,
} from '@/lib/schedule/addSchedule';
import { useBusy } from '@/lib/ui/useBusy';
import { useInviteLookup } from './useInviteLookup';
import { INITIAL_GROUP, type GroupForm } from './useOnboarding';

/**
 * "Adicionar escala" (`/escala/adicionar`) para quem já usa o app: escolhe o jeito (pessoal, entrar com código ou
 * criar grupo) e segue para o assistente de escala, sem refazer perfil e permissões do onboarding.
 */
export function useAddSchedule() {
  const router = useRouter();
  const { createGroup } = useMockStore();
  const { busy, run } = useBusy();
  const [choice, setChoice] = useState<AddScheduleChoice | null>(null);
  const [form, setForm] = useState<GroupForm>(INITIAL_GROUP);
  const lookup = useInviteLookup(choice === 'join' ? form.code : '');

  const ready =
    choice === 'personal' ||
    (choice === 'join' && lookup.status === 'found') ||
    (choice === 'create' && !!form.name.trim());

  const create = () =>
    run(async () => {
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
        toast.success(`Grupo "${form.name.trim()}" criado`);
        router.push(createdGroupHref(id, form.onDuty));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Não foi possível criar o grupo.');
      }
    });

  const submit = () => {
    if (!ready) return;
    if (choice === 'personal') router.push(PERSONAL_SCHEDULE_HREF);
    else if (choice === 'join' && lookup.invite)
      router.push(joinScheduleHref(lookup.invite.groupId, lookup.invite.code));
    else if (choice === 'create') void create();
  };

  return {
    choice,
    setChoice,
    form,
    patchForm: (patch: Partial<GroupForm>) => setForm((f) => ({ ...f, ...patch })),
    invite: lookup.invite,
    inviteStatus: lookup.status,
    inviteError: lookup.error,
    busy,
    ready,
    submit,
  };
}

export type AddSchedule = ReturnType<typeof useAddSchedule>;
