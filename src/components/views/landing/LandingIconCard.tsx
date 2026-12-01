import type { ComponentProps } from 'react';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import type { LandingItem } from './landingContent';

export interface LandingIconCardProps extends Omit<ComponentProps<'li'>, 'title'> {
  item: LandingItem;
  classNames?: Partial<Record<'root' | 'icon' | 'title' | 'text', string>>;
}

/** Item com ícone em quadrado colorido, título e texto curto (funcionalidades e benefícios). */
export function LandingIconCard({ item, className, classNames, ...props }: LandingIconCardProps) {
  const { icon: Icon, title, text, tone } = item;
  return (
    <li
      data-slot="landing-icon-card"
      data-tone={tone}
      {...props}
      className={cn('flex gap-4 rounded-2xl border bg-card p-5', classNames?.root, className)}
    >
      <span
        data-slot="landing-icon-card-icon"
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-xl border',
          TONES[tone].soft,
          classNames?.icon,
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 space-y-1">
        <h3 data-slot="landing-icon-card-title" className={cn('font-semibold', classNames?.title)}>
          {title}
        </h3>
        <p data-slot="landing-icon-card-text" className={cn('text-sm text-muted-foreground', classNames?.text)}>
          {text}
        </p>
      </div>
    </li>
  );
}
