import type { ComponentProps, ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export const SELECT_CLASS =
  'h-11 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';

export interface PrefRowProps extends Omit<ComponentProps<'div'>, 'title'> {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}

/** Linha de preferência com rótulo (para um controle `id`) à esquerda e o controle à direita. */
export function PrefRow({ id, title, hint, children, className, ...props }: PrefRowProps) {
  return (
    <div data-slot="pref-row" {...props} className={cn('flex min-h-14 items-center gap-3 py-3', className)}>
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="text-sm font-medium">
          {title}
        </Label>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

export interface PrefSwitchRowProps extends Omit<ComponentProps<'div'>, 'title' | 'onChange'> {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

/** Linha de preferência com interruptor. */
export function PrefSwitchRow({ title, hint, checked, onChange, className, ...props }: PrefSwitchRowProps) {
  return (
    <div data-slot="pref-switch-row" {...props} className={cn('flex min-h-14 items-center gap-3 py-3', className)}>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  );
}
