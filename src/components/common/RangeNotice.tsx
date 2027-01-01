import { CloudOff, LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { RangeStatus } from '@/lib/mock/shiftRange';
import { cn } from '@/lib/utils';

export interface RangeNoticeProps extends Omit<ComponentProps<'p'>, 'children'> {
  status: RangeStatus;
}

/** Período antigo que ainda não chegou do banco (A-12): sem isto, o mês vazio pareceria "sem plantões". */
export function RangeNotice({ status, className, ...props }: RangeNoticeProps) {
  if (status === 'ready') return null;
  const loading = status === 'loading';
  const Icon = loading ? LoaderCircle : CloudOff;
  return (
    <p
      data-slot="range-notice"
      data-state={status}
      role="status"
      {...props}
      className={cn('flex items-center gap-2 rounded-xl border bg-card p-3 text-sm text-muted-foreground', className)}
    >
      <Icon className={cn('size-4 shrink-0', loading && 'animate-spin motion-reduce:animate-none')} aria-hidden />
      {loading
        ? 'Buscando este período…'
        : 'Não deu para buscar este período. Confira a internet: o app tenta de novo sozinho.'}
    </p>
  );
}
