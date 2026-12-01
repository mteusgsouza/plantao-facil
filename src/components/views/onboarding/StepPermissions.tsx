'use client';

import type { ComponentProps } from 'react';
import { Bell, CalendarCheck } from 'lucide-react';
import { SettingSwitchRow } from '@/components/common/SettingRow';
import { cn } from '@/lib/utils';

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
      <SettingSwitchRow
        variant="card"
        icon={<Bell className="size-5" />}
        title="Notificações"
        checked={notif}
        onCheckedChange={onNotif}
        description="Lembretes de plantão, trocas e convites. Os avisos respeitam seu sono: nada toca no seu horário de silêncio."
      />
      <SettingSwitchRow
        variant="card"
        icon={<CalendarCheck className="size-5" />}
        title="Google Agenda"
        checked={gcal}
        onCheckedChange={onGcal}
        description="Compromissos pessoais viram horários indisponíveis, para evitar conflito com plantões. Seu gerente só vê “indisponível”."
      />
    </div>
  );
}
