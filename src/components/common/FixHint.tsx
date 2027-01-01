import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface FixHintProps extends ComponentProps<'div'> {
  /** O que resolve, com um toque ("Usar 18h30"). Sem ele, só o texto. */
  actionLabel?: string;
  onAction?: () => void;
  /** Leva à tela que resolve (em vez de `onAction`). */
  href?: string;
  classNames?: Partial<Record<'root' | 'icon' | 'text' | 'action', string>>;
}

/**
 * Engano provável num formulário (L-08): aparece só quando algo parece errado, diz o quê e oferece o conserto num toque.
 * Não serve para dica ou explicação fixa.
 */
export function FixHint({ actionLabel, onAction, href, children, className, classNames, ...props }: FixHintProps) {
  const action = cn('h-11 w-full', classNames?.action);
  return (
    <div
      data-slot="fix-hint"
      role="status"
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border p-3 text-sm', TONES.warn.soft, classNames?.root, className)}
    >
      <p className={cn('flex gap-2', classNames?.text)}>
        <TriangleAlert className={cn('mt-0.5 size-4 shrink-0', classNames?.icon)} aria-hidden />
        <span className="num">{children}</span>
      </p>
      {actionLabel && href ? (
        <Link href={href} className={cn(buttonVariants({ variant: 'outline' }), action, 'text-foreground')}>
          {actionLabel}
        </Link>
      ) : null}
      {actionLabel && onAction ? (
        <Button type="button" variant="outline" className={cn(action, 'text-foreground')} onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
