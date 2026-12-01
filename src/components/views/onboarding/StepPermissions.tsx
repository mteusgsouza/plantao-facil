'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Bell, CalendarCheck } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface PermissionRowProps extends Omit<ComponentProps<'div'>, 'title' | 'onChange'> {
  icon: ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

export function PermissionRow({
  icon,
  title,
  description,
  checked,
  onChange,
  className,
  ...props
}: PermissionRowProps) {
  const id = `perm-${title}`;
  return (
    <div
      data-slot="permission-row"
      data-state={checked ? 'on' : 'off'}
      {...props}
      className={cn('flex items-start gap-3 rounded-xl border bg-card p-4', className)}
    >
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="text-base font-semibold">
          {title}
        </Label>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={title} className="mt-1" />
    </div>
  );
}

export interface StepPermissionsProps extends ComponentProps<'div'> {
  notif: boolean;
  onNotif: (v: boolean) => void;
  gcal: boolean;
  onGcal: (v: boolean) => void;
}

/** Passo 3: notificações e Google Agenda. */
export function StepPermissions({ notif, onNotif, gcal, onGcal, className, ...props }: StepPermissionsProps) {
  return (
    <div data-slot="step-permissions" {...props} className={cn('space-y-5', className)}>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">Permissões</h1>
        <p className="text-muted-foreground">Você pode mudar isso depois, em Preferências.</p>
      </div>
      <PermissionRow
        icon={<Bell className="size-5" />}
        title="Notificações"
        checked={notif}
        onChange={onNotif}
        description="Lembretes de plantão, trocas e convites. Os avisos respeitam seu sono: nada toca no seu horário de silêncio."
      />
      <PermissionRow
        icon={<CalendarCheck className="size-5" />}
        title="Google Agenda"
        checked={gcal}
        onChange={onGcal}
        description="Compromissos pessoais viram horários indisponíveis, para evitar conflito com plantões. Seu gerente só vê “indisponível”."
      />
    </div>
  );
}
