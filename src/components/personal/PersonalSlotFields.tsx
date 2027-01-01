'use client';

import { useState, type ComponentProps } from 'react';
import { FormField } from '@/components/common/FormField';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Button } from '@/components/ui/button';
import { SLOT_HOURS, isSlotReady, withPeriod, withStart, type SlotDraft } from '@/lib/personal/slot';
import { dutyWindow } from '@/lib/schedule/dutyWindow';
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
  /** Sem o campo de dia (o dia já foi escolhido fora daqui). */
  hideDate?: boolean;
  /** Mostra só o horário já preenchido, com "Mudar horário" para abrir turno, início e duração. */
  compactTime?: boolean;
  /** Frase do resumo: "{summaryLabel} das 07h às 19h." */
  summaryLabel: string;
  classNames?: Partial<Record<'root' | 'date' | 'time' | 'summary', string>>;
}

type TimeFieldsProps = Pick<PersonalSlotFieldsProps, 'draft' | 'onChange' | 'group'>;

function TimeFields({ draft, onChange, group }: TimeFieldsProps) {
  return (
    <>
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
        inputProps={{
          type: 'time',
          value: draft.start,
          onChange: (e) => onChange(withStart(draft, e.target.value, group)),
        }}
      />
      <SegmentedControl
        variant="chips"
        label="Duração"
        value={String(draft.hours)}
        onChange={(v) => onChange({ ...draft, hours: Number(v) })}
        options={SLOT_HOURS.map((h) => ({ value: String(h), label: `${h}h` }))}
      />
    </>
  );
}

/** Campos de um plantão avulso da escala pessoal (dia, turno, início, duração): usado em "Marcar extra" e na troca. */
export function PersonalSlotFields({
  draft,
  onChange,
  group,
  dateLabel = 'Dia',
  dateMin,
  dateMax,
  hideDate = false,
  compactTime = false,
  summaryLabel,
  className,
  classNames,
  ...props
}: PersonalSlotFieldsProps) {
  const [open, setOpen] = useState(!compactTime);
  const window = dutyWindow(draft.start || '00:00', draft.hours);
  return (
    <div data-slot="personal-slot-fields" {...props} className={cn('flex flex-col gap-4', className, classNames?.root)}>
      {hideDate ? null : (
        <FormField
          label={dateLabel}
          classNames={{ root: classNames?.date }}
          inputProps={{
            type: 'date',
            value: draft.date,
            min: dateMin,
            max: dateMax,
            onChange: (e) => onChange({ ...draft, date: e.target.value }),
          }}
        />
      )}
      {open ? (
        <TimeFields draft={draft} onChange={onChange} group={group} />
      ) : (
        <div
          data-slot="personal-slot-time"
          className={cn('flex min-h-11 items-center justify-between gap-3 text-sm', classNames?.time)}
        >
          <p className="num">Horário: {window}</p>
          <Button variant="outline" className="h-11 shrink-0" onClick={() => setOpen(true)}>
            Mudar horário
          </Button>
        </div>
      )}
      {open && isSlotReady(draft) ? (
        <p data-slot="personal-slot-summary" className={cn('text-sm text-muted-foreground num', classNames?.summary)}>
          {summaryLabel} {window}.
        </p>
      ) : null}
    </div>
  );
}
