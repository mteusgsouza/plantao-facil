'use client';

import type { ComponentProps } from 'react';
import { CalendarDays, UserPlus, UsersRound, type LucideIcon } from 'lucide-react';
import { OptionCard } from '@/components/common/OptionCard';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { ADD_SCHEDULE_OPTIONS, MANY_SCHEDULES_NOTE, type AddScheduleChoice } from '@/lib/schedule/addSchedule';
import { cn } from '@/lib/utils';
import { CreateFields, JoinFields } from './StepGroupSetup';
import { useAddSchedule, type AddSchedule } from './useAddSchedule';

const ICONS: Record<AddScheduleChoice, LucideIcon> = {
  personal: CalendarDays,
  join: UserPlus,
  create: UsersRound,
};

function Choices({ a }: { a: AddSchedule }) {
  return (
    <div role="radiogroup" aria-label="Que escala adicionar" className="grid gap-2">
      {ADD_SCHEDULE_OPTIONS.map((o) => {
        const Icon = ICONS[o.id];
        return (
          <OptionCard key={o.id} selected={a.choice === o.id} onSelect={() => a.setChoice(o.id)}>
            <span className="flex items-center gap-2 font-semibold">
              <Icon className="size-5 text-primary" aria-hidden /> {o.title}
            </span>
            <span className="text-sm text-muted-foreground">{o.description}</span>
          </OptionCard>
        );
      })}
    </div>
  );
}

function submitLabel(a: AddSchedule) {
  if (a.choice === 'join') return 'Pedir para entrar';
  if (a.choice === 'create') return a.busy ? 'Criando…' : 'Criar grupo';
  return 'Continuar';
}

function Fields({ a }: { a: AddSchedule }) {
  if (a.choice === 'join')
    return (
      <JoinFields
        form={a.form}
        onChange={a.patchForm}
        invite={a.invite}
        status={a.inviteStatus}
        error={a.inviteError}
      />
    );
  if (a.choice === 'create') return <CreateFields form={a.form} onChange={a.patchForm} />;
  return null;
}

/** "Adicionar escala" (`/escala/adicionar`): pessoal, entrar num grupo com código ou criar um grupo (G-06). */
export function AddScheduleView({ className, ...props }: ComponentProps<'div'>) {
  const a = useAddSchedule();
  return (
    <div data-slot="add-schedule" {...props} className={cn('flex flex-col gap-4', className)}>
      <PageHeader title="Adicionar escala" subtitle={MANY_SCHEDULES_NOTE} back="/escala" />
      <Choices a={a} />
      <Fields a={a} />
      {a.choice ? (
        <Button className="h-11" disabled={!a.ready || a.busy} onClick={a.submit}>
          {submitLabel(a)}
        </Button>
      ) : null}
    </div>
  );
}
