import type { LucideIcon } from 'lucide-react';
import { TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

interface StatTileProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
  icon?: LucideIcon;
  className?: string;
}

export function StatTile({ label, value, hint, tone, icon: Icon, className }: StatTileProps) {
  return (
    <div className={cn('rounded-xl border bg-card p-3', tone && TONES[tone].soft, className)}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-xs font-medium', !tone && 'text-muted-foreground')}>{label}</span>
        {Icon ? <Icon className="size-4 opacity-70" /> : null}
      </div>
      <div className="mt-1 font-display num text-2xl font-extrabold leading-none">{value}</div>
      {hint ? <div className={cn('mt-1 text-xs', !tone && 'text-muted-foreground')}>{hint}</div> : null}
    </div>
  );
}
