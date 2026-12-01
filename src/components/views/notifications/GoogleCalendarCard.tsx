'use client';

import type { ComponentProps } from 'react';
import { SettingSwitchRow } from '@/components/common/SettingRow';
import type { NotificationPrefs } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface GoogleCalendarCardProps extends Omit<ComponentProps<'section'>, 'children'> {
  prefs: NotificationPrefs;
  onPatch: (patch: Partial<NotificationPrefs>) => void;
}

/** Preferências de sincronização com o Google Agenda. */
export function GoogleCalendarCard({ prefs, onPatch, className, ...props }: GoogleCalendarCardProps) {
  return (
    <section data-slot="google-calendar-card" {...props} className={cn('rounded-xl border bg-card px-4', className)}>
      <h2 className="pt-3 font-display text-base font-semibold">Google Agenda</h2>
      <div className="divide-y">
        <SettingSwitchRow
          title="Sincronizar com o Google Agenda"
          description="Seus plantões aparecem na sua agenda do Google"
          checked={prefs.googleCalendarSync}
          onCheckedChange={(v) => onPatch({ googleCalendarSync: v })}
        />
        <SettingSwitchRow
          title="Importar horários ocupados"
          description="Só marca você como indisponível; ninguém vê os detalhes"
          checked={prefs.googleFreeBusyImport}
          onCheckedChange={(v) => onPatch({ googleFreeBusyImport: v })}
        />
      </div>
    </section>
  );
}
