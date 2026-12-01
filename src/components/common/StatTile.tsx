import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface StatTileProps extends Omit<ComponentProps<'div'>, 'children'> {
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
  icon?: LucideIcon;
  classNames?: Partial<Record<'root' | 'label' | 'value' | 'hint', string>>;
}

export function StatTile({ label, value, hint, tone, icon: Icon, className, classNames, ...props }: StatTileProps) {
  return (
    <div
      data-slot="stat-tile"
      data-tone={tone}
      {...props}
      className={cn('rounded-xl border bg-card p-3', tone && TONES[tone].soft, classNames?.root, className)}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          data-slot="stat-tile-label"
          className={cn('text-xs font-medium', !tone && 'text-muted-foreground', classNames?.label)}
        >
          {label}
        </span>
        {Icon ? <Icon className="size-4 opacity-70" /> : null}
      </div>
      <div
        data-slot="stat-tile-value"
        className={cn('mt-1 font-display text-2xl leading-none font-extrabold num', classNames?.value)}
      >
        {value}
      </div>
      {hint ? (
        <div
          data-slot="stat-tile-hint"
          className={cn('mt-1 text-xs', !tone && 'text-muted-foreground', classNames?.hint)}
        >
          {hint}
        </div>
      ) : null}
    </div>
  );
}
