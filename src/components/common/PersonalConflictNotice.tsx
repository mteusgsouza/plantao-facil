import { AlertTriangle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { personalConflictMessage } from '@/lib/schedule/personalNotice';
import type { PersonalEvent } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface PersonalConflictNoticeProps extends Omit<ComponentProps<'p'>, 'children'> {
  /** Eventos da agenda pessoal do PRÓPRIO usuário que batem com o horário (vazio: não renderiza). */
  events?: PersonalEvent[];
  /** Verbo do aviso: "aceitar" (padrão), "confirmar"... */
  action?: string;
}

/** Aviso (não bloqueia) de compromisso pessoal no mesmo horário, mostrado antes de aceitar/confirmar. */
export function PersonalConflictNotice({ events, action, className, ...props }: PersonalConflictNoticeProps) {
  if (!events?.length) return null;
  return (
    <p
      data-slot="personal-conflict-notice"
      {...props}
      className={cn(
        'tone-warn flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
        className,
      )}
    >
      <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{personalConflictMessage(events, action)}</span>
    </p>
  );
}
