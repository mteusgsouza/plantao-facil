'use client';

import type { ComponentProps } from 'react';
import { Bell, CalendarCheck } from 'lucide-react';
import { SettingRow, SettingSwitchRow } from '@/components/common/SettingRow';
import { cn } from '@/lib/utils';

export interface StepPermissionsProps extends ComponentProps<'div'> {
  notif: boolean;
  onNotif: (v: boolean) => void;
  /** Esconde o Google Agenda (quem só gerencia o grupo não tem escala nem compromissos a cruzar). */
  showGcal?: boolean;
}

/** Passo 3: notificações e um aviso de que o Google Agenda se liga depois, em Preferências (V-05). */
export function StepPermissions({ notif, onNotif, showGcal = true, className, ...props }: StepPermissionsProps) {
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
      {showGcal ? (
        <SettingRow
          variant="card"
          icon={<CalendarCheck className="size-5" />}
          title="Google Agenda (opcional)"
          description="Depois você pode trazer os compromissos da sua agenda do Google para cá, só para você e só para leitura: o app não escreve nada no seu Google. Para ligar: Mais › Notificações › Preferências."
        >
          <span className="sr-only">Disponível em Preferências</span>
        </SettingRow>
      ) : null}
    </div>
  );
}
