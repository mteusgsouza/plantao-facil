'use client';

import { ChevronDown } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { SelectableRow } from '@/components/common/SelectableRow';
import { shiftWhenLabel } from '@/lib/schedule/shiftTurn';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface SwapShiftPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  shifts: Shift[];
  value?: string;
  onChange: (shiftId: string) => void;
  /** Nome da escala de cada plantão (mostrado quando há mais de uma escala pessoal). */
  scheduleName?: (shift: Shift) => string | undefined;
  classNames?: Partial<Record<'root' | 'row' | 'toggle', string>>;
}

/**
 * Escolha de qual plantão pessoal a pessoa passou adiante na troca (uma só). Aberta enquanto nada foi escolhido;
 * ao escolher, recolhe e mostra só o plantão escolhido, que reabre a lista ao ser tocado.
 */
export function SwapShiftPicker({
  shifts,
  value,
  onChange,
  scheduleName,
  className,
  classNames,
  ...props
}: SwapShiftPickerProps) {
  const [open, setOpen] = useState(!value);
  const chosen = shifts.find((s) => s.id === value);
  const collapsed = !open && !!chosen;
  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
  };
  return (
    <div
      data-slot="swap-shift-picker"
      data-state={collapsed ? 'collapsed' : 'open'}
      role="radiogroup"
      aria-label="Plantão que você trocou"
      {...props}
      className={cn('flex flex-col gap-2', className, classNames?.root)}
    >
      {collapsed ? (
        <SelectableRow
          mode="radio"
          className={classNames?.row}
          checked
          onCheckedChange={() => setOpen(true)}
          title={<span className="num">{shiftWhenLabel(chosen)}</span>}
          subtitle={scheduleName?.(chosen)}
          meta={
            <span
              data-slot="swap-shift-toggle"
              className={cn('flex items-center gap-1 text-xs text-muted-foreground', classNames?.toggle)}
            >
              Trocar <ChevronDown className="size-4" aria-hidden />
            </span>
          }
        />
      ) : (
        shifts.map((s) => (
          <SelectableRow
            key={s.id}
            mode="radio"
            className={classNames?.row}
            checked={s.id === value}
            onCheckedChange={() => choose(s.id)}
            title={<span className="num">{shiftWhenLabel(s)}</span>}
            subtitle={scheduleName?.(s)}
          />
        ))
      )}
    </div>
  );
}
