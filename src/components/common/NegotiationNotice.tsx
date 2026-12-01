import { MessagesSquare } from 'lucide-react';
import type { ComponentProps } from 'react';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface NegotiationNoticeProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Primeiro nome de quem precisa concordar (vai na frase "Converse com ... antes"). */
  name: string;
  classNames?: Partial<Record<'root' | 'icon' | 'text', string>>;
}

/** Aviso de que alterações de plantão devem ser combinadas com antecedência antes de enviar o pedido. */
export function NegotiationNotice({ name, className, classNames, ...props }: NegotiationNoticeProps) {
  return (
    <div
      data-slot="negotiation-notice"
      role="note"
      {...props}
      className={cn('flex gap-2 rounded-lg border p-3 text-sm', TONES.warn.soft, classNames?.root, className)}
    >
      <MessagesSquare className={cn('mt-0.5 size-4 shrink-0', classNames?.icon)} aria-hidden />
      <p className={classNames?.text}>
        <span className="font-medium">Alterações precisam ser combinadas com antecedência.</span> Converse com {name}{' '}
        antes de enviar o pedido.
      </p>
    </div>
  );
}
