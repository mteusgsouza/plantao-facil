'use client';

import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { GroupColor } from '@/lib/types';
import { GROUP_COLOR_LABEL, GROUP_COLORS, groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface ColorSwatchPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  value: GroupColor;
  onChange: (color: GroupColor) => void;
  /** Rótulo para leitor de tela. */
  label?: string;
  classNames?: Partial<Record<'root' | 'swatch', string>>;
}

/** Escolha de uma das cores da paleta de grupos (tokens `--grp-*`). Cada cor é um alvo de 44px; estado em `data-selected`. */
export function ColorSwatchPicker({
  value,
  onChange,
  label = 'Cor',
  className,
  classNames,
  ...props
}: ColorSwatchPickerProps) {
  return (
    <div
      data-slot="color-swatch-picker"
      role="radiogroup"
      aria-label={label}
      {...props}
      className={cn('flex flex-wrap gap-2', classNames?.root, className)}
    >
      {GROUP_COLORS.map((c) => {
        const selected = c === value;
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={GROUP_COLOR_LABEL[c]}
            data-slot="color-swatch"
            data-selected={selected ? '' : undefined}
            onClick={() => onChange(c)}
            className={cn(
              'flex size-11 items-center justify-center rounded-full border-2 border-transparent outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[selected]:border-foreground',
              classNames?.swatch,
            )}
          >
            <span
              className="flex size-7 items-center justify-center rounded-full text-background"
              style={{ backgroundColor: groupColorVars(c).strong }}
            >
              {selected ? <Check className="size-4" aria-hidden /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
