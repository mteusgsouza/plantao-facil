import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps extends Omit<ComponentProps<'div'>, 'title'> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  classNames?: Partial<Record<'root' | 'icon' | 'title' | 'description' | 'action', string>>;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  classNames,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      {...props}
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center',
        classNames?.root,
        className,
      )}
    >
      {Icon ? (
        <div
          data-slot="empty-state-icon"
          className={cn(
            'flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground',
            classNames?.icon,
          )}
        >
          <Icon className="size-5" />
        </div>
      ) : null}
      <p data-slot="empty-state-title" className={cn('font-medium', classNames?.title)}>
        {title}
      </p>
      {description ? (
        <p
          data-slot="empty-state-description"
          className={cn('max-w-sm text-sm text-muted-foreground', classNames?.description)}
        >
          {description}
        </p>
      ) : null}
      {action ? (
        <div data-slot="empty-state-action" className={cn('mt-2', classNames?.action)}>
          {action}
        </div>
      ) : null}
    </div>
  );
}
