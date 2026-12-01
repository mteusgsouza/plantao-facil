'use client';

import type { ComponentProps } from 'react';
import { UserPlus, Users, UsersRound } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { CountStepper } from './CountStepper';
import { OptionCard } from './PatternPicker';
import type { GroupForm } from './useOnboarding';

export interface InviteInfo {
  groupName: string;
  members: number;
  manager: string;
}

interface FormPartProps {
  form: GroupForm;
  onChange: (patch: Partial<GroupForm>) => void;
}

function JoinFields({ form, onChange, invite }: FormPartProps & { invite: InviteInfo }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="code">Código ou link de convite</Label>
        <Input
          id="code"
          value={form.code}
          onChange={(e) => onChange({ code: e.target.value })}
          placeholder="Ex.: UTI-4821 ou escala.app/c/uti"
          className="h-11"
          autoComplete="off"
        />
      </div>
      {form.code.trim() ? (
        <div className="flex items-center gap-3 rounded-xl border bg-card p-3" aria-live="polite">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{invite.groupName}</p>
            <p className="text-sm text-muted-foreground">
              <span className="num">{invite.members}</span> membros · gerente {invite.manager}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CreateFields({ form, onChange }: FormPartProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="gname">Nome do grupo</Label>
        <Input
          id="gname"
          value={form.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Ex.: Centro Cirúrgico"
          className="h-11"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ds">Turno diurno</Label>
          <Input
            id="ds"
            type="time"
            value={form.dayStart}
            onChange={(e) => onChange({ dayStart: e.target.value })}
            className="h-11 num"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ns">Turno noturno</Label>
          <Input
            id="ns"
            type="time"
            value={form.nightStart}
            onChange={(e) => onChange({ nightStart: e.target.value })}
            className="h-11 num"
          />
        </div>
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
  invite: InviteInfo;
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
