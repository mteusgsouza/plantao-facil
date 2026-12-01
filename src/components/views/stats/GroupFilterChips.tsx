import { cn } from '@/lib/utils';

export interface GroupChip {
  id: string | undefined;
  label: string;
}

export interface GroupFilterChipsProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  chips: GroupChip[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}

export function GroupFilterChips({ chips, value, onChange, className, ...props }: GroupFilterChipsProps) {
  return (
    <div
      data-slot="group-filter-chips"
      role="group"
      aria-label="Filtrar por grupo"
      {...props}
      className={cn('mb-4 flex flex-wrap gap-2', className)}
    >
      {chips.map((c) => (
        <button
          key={c.label}
          type="button"
          aria-pressed={value === c.id}
          data-selected={value === c.id || undefined}
          onClick={() => onChange(c.id)}
          className={cn(
            'min-h-11 rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === c.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
