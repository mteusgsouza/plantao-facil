import { ArrowLeftRight, CalendarDays, Users, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
  tone: string;
}

const FEATURES: Feature[] = [
  { icon: CalendarDays, title: 'Sua escala no calendário', text: '12x36, 24x72 e outras', tone: 'tone-day' },
  {
    icon: ArrowLeftRight,
    title: 'Trocas entre colegas',
    text: 'Sem planilha nem grupo de mensagem',
    tone: 'tone-night',
  },
  { icon: Users, title: 'Lotação do grupo', text: 'Quem está de plantão em cada dia', tone: 'tone-ok' },
];

export interface LoginFeaturesProps extends ComponentProps<'ul'> {
  classNames?: Partial<Record<'root' | 'item' | 'icon' | 'title' | 'text', string>>;
}

/** O que o app faz, em três linhas curtas, para a tela de entrada. */
export function LoginFeatures({ className, classNames, ...props }: LoginFeaturesProps) {
  return (
    <ul data-slot="login-features" {...props} className={cn('space-y-3', classNames?.root, className)}>
      {FEATURES.map(({ icon: Icon, title, text, tone }) => (
        <li key={title} data-slot="login-feature" className={cn('flex items-center gap-3', classNames?.item)}>
          <span
            data-slot="login-feature-icon"
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl border',
              tone,
              classNames?.icon,
            )}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 text-left">
            <span data-slot="login-feature-title" className={cn('block text-sm font-semibold', classNames?.title)}>
              {title}
            </span>
            <span
              data-slot="login-feature-text"
              className={cn('block text-sm text-muted-foreground', classNames?.text)}
            >
              {text}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
