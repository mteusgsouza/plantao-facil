'use client';

import type { ComponentProps } from 'react';
import { FormField } from '@/components/common/FormField';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SLOT_HOURS, isSlotReady, slotWindowLabel, withPeriod, type SlotDraft } from '@/lib/personal/slot';
import { cn } from '@/lib/utils';

export interface PersonalSlotFieldsProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  draft: SlotDraft;
  onChange: (draft: SlotDraft) => void;
  /** Início padrão de cada turno (da escala). */
  group?: { dayStart?: string; nightStart?: string };
  dateLabel?: string;
  /** Limites do seletor de dia (`yyyy-MM-dd`). */
  dateMin?: string;
  dateMax?: string;
  /** Dia fixo: não dá para mudar. */
  dateLocked?: boolean;
  /** Frase do resumo: "{summaryLabel} das 07h às 19h." */
  summaryLabel: string;
  classNames?: Partial<Record<'root' | 'date' | 'summary', string>>;
}

/** Campos de um plantão avulso da escala pessoal (dia, turno, início, duração): usado em "Marcar extra" e na troca. */
export function PersonalSlotFields({
  draft,
  onChange,
  group,
  dateLabel = 'Dia',
  dateMin,
  dateMax,
  dateLocked,
  summaryLabel,
  className,
  classNames,
  ...props
}: PersonalSlotFieldsProps) {
  const set = (patch: Partial<SlotDraft>) => onChange({ ...draft, ...patch });
  return (
    <div data-slot="personal-slot-fields" {...props} className={cn('flex flex-col gap-4', className, classNames?.root)}>
      <FormField
        label={dateLabel}
        classNames={{ root: classNames?.date }}
        inputProps={{
          type: 'date',
          value: draft.date,
          min: dateMin,
          max: dateMax,
          disabled: dateLocked,
          onChange: (e) => set({ date: e.target.value }),
        }}
      />
      <SegmentedControl
        label="Turno"
        value={draft.period}
        onChange={(p) => onChange(withPeriod(draft, p, group))}
        options={[
          { value: 'day', label: 'Diurno' },
          { value: 'night', label: 'Noturno' },
        ]}
      />
      <FormField
        label="Começa às"
        classNames={{ input: 'w-36 num' }}
        inputProps={{ type: 'time', value: draft.start, onChange: (e) => set({ start: e.target.value }) }}
      />
      <SegmentedControl
        variant="chips"
        label="Duração"
        value={String(draft.hours)}
        onChange={(v) => set({ hours: Number(v) })}
        options={SLOT_HOURS.map((h) => ({ value: String(h), label: `${h}h` }))}
      />
      {isSlotReady(draft) ? (
        <p data-slot="personal-slot-summary" className={cn('text-sm text-muted-foreground num', classNames?.summary)}>
          {summaryLabel} {slotWindowLabel(draft)}.
        </p>
      ) : null}
    </div>
  );
}
