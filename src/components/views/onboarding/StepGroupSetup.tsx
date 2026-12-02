'use client';

import type { ComponentProps } from 'react';
import { CircleCheck, UserPlus, Users, UsersRound } from 'lucide-react';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';
import { CountStepper } from '@/components/common/CountStepper';
import { OptionCard } from '@/components/common/OptionCard';
import type { GroupForm } from './useOnboarding';

export interface InviteInfo {
  groupId: string;
  groupName: string;
  members: number;
  manager: string;
}

interface FormPartProps {
  form: GroupForm;
  onChange: (patch: Partial<GroupForm>) => void;
}

/** Grupo do convite já encontrado: não é uma escolha, é a confirmação de onde a pessoa vai entrar. */
function InviteFound({ invite }: { invite: InviteInfo }) {
  return (
    <div
      data-slot="invite-found"
      data-state="found"
      aria-live="polite"
      className="space-y-2 rounded-xl border border-brand bg-brand/10 p-3 ring-1 ring-brand/30"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-brand uppercase">
        <CircleCheck className="size-4" aria-hidden /> Grupo encontrado
      </p>
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
          <Users className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{invite.groupName}</p>
          <p className="text-sm text-muted-foreground">
            <span className="num">{invite.members}</span> membros · gerente {invite.manager}
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Toque em “Pedir para entrar”. O gerente aprova sua entrada depois que você informar sua escala.
      </p>
    </div>
  );
}

function InviteNotFound() {
  return (
    <p
      data-slot="invite-not-found"
      data-state="not-found"
      role="alert"
      className="rounded-xl border border-critical-border bg-critical-soft p-3 text-sm text-critical-fg"
    >
      Nenhum grupo com esse código. Confira com o gerente.
    </p>
  );
}

function JoinFields({ form, onChange, invite }: FormPartProps & { invite: InviteInfo | null }) {
  return (
    <div className="space-y-3">
      <FormField
        label="Código ou link de convite"
        inputProps={{
          value: form.code,
          onChange: (e) => onChange({ code: e.target.value }),
          placeholder: 'Ex.: UTI-4821 ou link do convite',
          autoComplete: 'off',
        }}
      />
      {form.code.trim() ? invite ? <InviteFound invite={invite} /> : <InviteNotFound /> : null}
    </div>
  );
}

function CreateFields({ form, onChange }: FormPartProps) {
  return (
    <div className="space-y-4">
      <FormField
        label="Nome do grupo"
        inputProps={{
          value: form.name,
          onChange: (e) => onChange({ name: e.target.value }),
          placeholder: 'Ex.: Centro Cirúrgico',
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Turno diurno"
          classNames={{ input: 'num' }}
          inputProps={{ type: 'time', value: form.dayStart, onChange: (e) => onChange({ dayStart: e.target.value }) }}
        />
        <FormField
          label="Turno noturno"
          classNames={{ input: 'num' }}
          inputProps={{
            type: 'time',
            value: form.nightStart,
            onChange: (e) => onChange({ nightStart: e.target.value }),
          }}
        />
      </div>
      <div className="space-y-2">
        <CountStepper
          label="Mínimo de pessoas de dia"
          value={form.minDay}
          onChange={(minDay) => onChange({ minDay })}
        />
        <CountStepper
          label="Mínimo de pessoas à noite"
          value={form.minNight}
          onChange={(minNight) => onChange({ minNight })}
        />
      </div>
    </div>
  );
}

export interface StepGroupSetupProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  form: GroupForm;
  onChange: (patch: Partial<GroupForm>) => void;
  invite: InviteInfo | null;
}

/** Passo 2: entrar em um grupo (convite) ou criar um novo. */
export function StepGroupSetup({ form, onChange, invite, className, ...props }: StepGroupSetupProps) {
  return (
    <div data-slot="step-group-setup" {...props} className={cn('space-y-5', className)}>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">Seu grupo de escala</h1>
        <p className="text-muted-foreground">Entre no grupo da sua equipe ou crie um novo.</p>
      </div>
      <div role="radiogroup" aria-label="Como começar" className="grid grid-cols-2 gap-2">
        <OptionCard selected={form.mode === 'join'} onSelect={() => onChange({ mode: 'join' })}>
          <UserPlus className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">Entrar em um grupo</span>
          <span className="text-xs text-muted-foreground">Tenho um convite</span>
        </OptionCard>
        <OptionCard selected={form.mode === 'create'} onSelect={() => onChange({ mode: 'create' })}>
          <UsersRound className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">Criar grupo</span>
          <span className="text-xs text-muted-foreground">Sou gerente</span>
        </OptionCard>
      </div>
      {form.mode === 'join' ? (
        <JoinFields form={form} onChange={onChange} invite={invite} />
      ) : (
        <CreateFields form={form} onChange={onChange} />
      )}
    </div>
  );
}
