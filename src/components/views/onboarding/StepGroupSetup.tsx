'use client';

import type { ComponentProps } from 'react';
import { CalendarDays, CircleCheck, UserPlus, Users, UsersRound } from 'lucide-react';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';
import { CountStepper } from '@/components/common/CountStepper';
import { OptionCard } from '@/components/common/OptionCard';
import { SelectableRow } from '@/components/common/SelectableRow';
import type { GroupForm } from './useOnboarding';

export interface InviteInfo {
  groupId: string;
  groupName: string;
  members: number;
  manager: string;
  /** Código normalizado do convite (vai para o assistente de escala). */
  code: string;
}

/** Situação da busca do convite digitado. */
export type InviteStatus = 'idle' | 'searching' | 'found' | 'notfound' | 'error';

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

function InviteNotFound({ error }: { error?: string }) {
  return (
    <p
      data-slot="invite-not-found"
      data-state={error ? 'error' : 'not-found'}
      role="alert"
      className="rounded-xl border border-critical-border bg-critical-soft p-3 text-sm text-critical-fg"
    >
      {error
        ? `Não foi possível procurar o grupo agora (${error}). Tente de novo.`
        : 'Nenhum grupo com esse código. Confira com o gerente.'}
    </p>
  );
}

function InviteSearching() {
  return (
    <p data-slot="invite-searching" data-state="searching" aria-live="polite" className="text-sm text-muted-foreground">
      Procurando grupo…
    </p>
  );
}

function InviteResult({ status, invite, error }: { status: InviteStatus; invite: InviteInfo | null; error?: string }) {
  if (status === 'searching') return <InviteSearching />;
  if (status === 'found' && invite) return <InviteFound invite={invite} />;
  if (status === 'notfound' || status === 'error') return <InviteNotFound error={error} />;
  return null;
}

interface LookupProps {
  invite: InviteInfo | null;
  status: InviteStatus;
  error?: string;
}

type FieldsProps = FormPartProps & Omit<ComponentProps<'div'>, 'onChange'>;

export function JoinFields({ form, onChange, invite, status, error, className, ...props }: FieldsProps & LookupProps) {
  return (
    <div data-slot="join-fields" {...props} className={cn('space-y-3', className)}>
      <FormField
        label="Código ou link de convite"
        inputProps={{
          value: form.code,
          onChange: (e) => onChange({ code: e.target.value }),
          placeholder: 'Ex.: UTI-4821 ou link do convite',
          autoComplete: 'off',
        }}
      />
      <InviteResult status={status} invite={invite} error={error} />
    </div>
  );
}

function DutyChoice({ form, onChange }: FormPartProps) {
  return (
    <div
      data-slot="duty-choice"
      role="radiogroup"
      aria-label="Você também faz plantão neste grupo?"
      className="space-y-2"
    >
      <p className="text-sm font-medium">Você também faz plantão neste grupo?</p>
      <SelectableRow
        mode="radio"
        checked={!form.onDuty}
        onCheckedChange={() => onChange({ onDuty: false })}
        title="Não, só vou gerenciar"
        subtitle="Sem escala nem Google Agenda neste grupo"
      />
      <SelectableRow
        mode="radio"
        checked={form.onDuty}
        onCheckedChange={() => onChange({ onDuty: true })}
        title="Sim, também faço plantão"
        subtitle="Você cadastra sua escala no fim"
      />
    </div>
  );
}

export function CreateFields({ form, onChange, className, ...props }: FieldsProps) {
  return (
    <div data-slot="create-fields" {...props} className={cn('space-y-4', className)}>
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
      <DutyChoice form={form} onChange={onChange} />
    </div>
  );
}

export interface StepGroupSetupProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  form: GroupForm;
  onChange: (patch: Partial<GroupForm>) => void;
  invite: InviteInfo | null;
  status: InviteStatus;
  error?: string;
}

function PersonalNote() {
  return (
    <p
      data-slot="personal-note"
      className="rounded-xl border border-brand bg-brand/10 p-3 text-sm text-muted-foreground"
    >
      Você cadastra seus plantões sem grupo e só você os vê: nenhum gerente nem colega. Dá para entrar num grupo depois.
    </p>
  );
}

/** Passo 2: entrar em um grupo (convite), criar um novo ou usar só a própria escala (sem grupo). */
export function StepGroupSetup({ form, onChange, invite, status, error, className, ...props }: StepGroupSetupProps) {
  return (
    <div data-slot="step-group-setup" {...props} className={cn('space-y-5', className)}>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">Como você quer usar o app?</h1>
        <p className="text-muted-foreground">Entre no grupo da sua equipe, crie um novo ou use só a sua escala.</p>
        <p data-slot="many-schedules-note" className="text-sm text-muted-foreground">
          Você pode ter mais de uma escala. Comece por uma; depois adicione outras em Mais › Minhas escalas.
        </p>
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
        <OptionCard
          className="col-span-2"
          selected={form.mode === 'personal'}
          onSelect={() => onChange({ mode: 'personal' })}
        >
          <CalendarDays className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">Só minha escala</span>
          <span className="text-xs text-muted-foreground">
            Cadastre seus plantões sem grupo. Só você vê. Dá para entrar num grupo depois.
          </span>
        </OptionCard>
      </div>
      {form.mode === 'join' ? (
        <JoinFields form={form} onChange={onChange} invite={invite} status={status} error={error} />
      ) : form.mode === 'create' ? (
        <CreateFields form={form} onChange={onChange} />
      ) : (
        <PersonalNote />
      )}
    </div>
  );
}
