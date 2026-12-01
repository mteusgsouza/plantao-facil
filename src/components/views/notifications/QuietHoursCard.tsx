'use client';

import type { ComponentProps } from 'react';
import { FormField } from '@/components/common/FormField';
import { SettingRow, SettingSwitchRow } from '@/components/common/SettingRow';
import type { NotificationPrefs } from '@/lib/types';
import { cn } from '@/lib/utils';
import { DAY_OPTIONS, NIGHT_OPTIONS, SELECT_CLASS } from './prefs-utils';

export interface QuietHoursCardProps extends Omit<ComponentProps<'section'>, 'children'> {
  prefs: NotificationPrefs;
  onPatch: (patch: Partial<NotificationPrefs>) => void;
}

function TimeField({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  return (
    <FormField
      label={label}
      classNames={{ input: 'num' }}
      inputProps={{ type: 'time', value, onChange: (e) => e.target.value && onCommit(e.target.value) }}
    />
  );
}

/** Horário de sono, lembretes de plantão, silêncio pós-noturno e urgentes. */
export function QuietHoursCard({ prefs, onPatch, className, ...props }: QuietHoursCardProps) {
  return (
    <section data-slot="quiet-hours-card" {...props} className={cn('rounded-xl border bg-card px-4', className)}>
      <h2 className="pt-3 font-display text-base font-semibold">Horário de sono</h2>
      <p className="text-xs text-muted-foreground">Sem avisos nesse período, exceto urgentes se você permitir.</p>
      <div className="grid grid-cols-2 gap-3 py-3">
        <TimeField label="Início" value={prefs.quietStart} onCommit={(v) => onPatch({ quietStart: v })} />
        <TimeField label="Fim" value={prefs.quietEnd} onCommit={(v) => onPatch({ quietEnd: v })} />
      </div>
      <div className="divide-y border-t">
        <SettingRow htmlFor="day-rem" title="Lembrete de plantão diurno" description="Quando avisar antes do diurno">
          <select
            id="day-rem"
            className={SELECT_CLASS}
            value={prefs.dayShiftReminder}
            onChange={(e) => onPatch({ dayShiftReminder: e.target.value as NotificationPrefs['dayShiftReminder'] })}
          >
            {DAY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow
          htmlFor="night-rem"
          title="Lembrete de plantão noturno"
          description="Quando avisar antes do noturno"
        >
          <select
            id="night-rem"
            className={SELECT_CLASS}
            value={prefs.nightShiftReminder}
            onChange={(e) => onPatch({ nightShiftReminder: e.target.value as NotificationPrefs['nightShiftReminder'] })}
          >
            {NIGHT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingSwitchRow
          title="Silêncio depois do noturno"
          description="Sem avisos das 07h às 14h no dia em que você sai de um noturno"
          checked={prefs.postNightSilence}
          onCheckedChange={(v) => onPatch({ postNightSilence: v })}
        />
        <SettingSwitchRow
          title="Permitir urgentes"
          description="Avisos urgentes (como falta de última hora) ignoram o silêncio"
          checked={prefs.allowUrgent}
          onCheckedChange={(v) => onPatch({ allowUrgent: v })}
        />
      </div>
    </section>
  );
}
