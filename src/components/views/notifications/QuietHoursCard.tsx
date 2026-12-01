'use client';

import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { NotificationPrefs } from '@/lib/types';
import { cn } from '@/lib/utils';
import { PrefRow, PrefSwitchRow, SELECT_CLASS } from './PrefRows';
import { DAY_OPTIONS, NIGHT_OPTIONS } from './prefs-utils';

export interface QuietHoursCardProps extends Omit<ComponentProps<'section'>, 'children'> {
  prefs: NotificationPrefs;
  onPatch: (patch: Partial<NotificationPrefs>) => void;
}

function TimeField({
  id,
  label,
  value,
  onCommit,
}: {
  id: string;
  label: string;
  value: string;
  onCommit: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="time"
        className="h-11 num"
        value={value}
        onChange={(e) => e.target.value && onCommit(e.target.value)}
      />
    </div>
  );
}

/** Horário de sono, lembretes de plantão, silêncio pós-noturno e urgentes. */
export function QuietHoursCard({ prefs, onPatch, className, ...props }: QuietHoursCardProps) {
  return (
    <section data-slot="quiet-hours-card" {...props} className={cn('rounded-xl border bg-card px-4', className)}>
      <h2 className="pt-3 font-display text-base font-semibold">Horário de sono</h2>
      <p className="text-xs text-muted-foreground">Sem avisos nesse período, exceto urgentes se você permitir.</p>
      <div className="grid grid-cols-2 gap-3 py-3">
        <TimeField
          id="quiet-start"
          label="Início"
          value={prefs.quietStart}
          onCommit={(v) => onPatch({ quietStart: v })}
        />
        <TimeField id="quiet-end" label="Fim" value={prefs.quietEnd} onCommit={(v) => onPatch({ quietEnd: v })} />
      </div>
      <div className="divide-y border-t">
        <PrefRow id="day-rem" title="Lembrete de plantão diurno" hint="Quando avisar antes do diurno">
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
        </PrefRow>
        <PrefRow id="night-rem" title="Lembrete de plantão noturno" hint="Quando avisar antes do noturno">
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
        </PrefRow>
        <PrefSwitchRow
          title="Silêncio depois do noturno"
          hint="Sem avisos das 07h às 14h no dia em que você sai de um noturno"
          checked={prefs.postNightSilence}
          onChange={(v) => onPatch({ postNightSilence: v })}
        />
        <PrefSwitchRow
          title="Permitir urgentes"
          hint="Avisos urgentes (como falta de última hora) ignoram o silêncio"
          checked={prefs.allowUrgent}
          onChange={(v) => onPatch({ allowUrgent: v })}
        />
      </div>
    </section>
  );
}
