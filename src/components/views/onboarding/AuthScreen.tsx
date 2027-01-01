'use client';

import { ChevronLeft, Loader2 } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface AuthScreenProps extends Omit<ComponentProps<'form'>, 'onSubmit' | 'title'> {
  title: string;
  /** Sem `onBack` não há "Voltar". */
  onBack?: () => void;
  onSubmit: () => void;
}

/** Moldura das telas de e-mail: "Voltar", título e um formulário de verdade (Enter envia). */
export function AuthScreen({ title, onBack, onSubmit, className, children, ...props }: AuthScreenProps) {
  return (
    <form
      data-slot="auth-screen"
      // `post` e `noValidate`: senha nunca vai para a URL e as mensagens de erro são as nossas.
      method="post"
      noValidate
      {...props}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={cn('space-y-4', className)}
    >
      <div data-slot="auth-screen-header">
        {onBack ? (
          <Button type="button" variant="ghost" className="-ml-2 h-11 gap-1 px-2" onClick={onBack}>
            <ChevronLeft className="size-4" aria-hidden />
            Voltar
          </Button>
        ) : null}
        <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      </div>
      {children}
    </form>
  );
}

export interface SubmitButtonProps extends ComponentProps<typeof Button> {
  pending: boolean;
}

export function SubmitButton({ pending, className, children, ...props }: SubmitButtonProps) {
  return (
    <Button
      data-slot="auth-submit"
      type="submit"
      size="lg"
      disabled={pending}
      aria-busy={pending}
      {...props}
      className={cn('h-12 w-full gap-2 rounded-xl text-base', className)}
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  );
}

/** Ação secundária em forma de link, com alvo de toque de 44px. */
export function TextButton({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      data-slot="auth-text-button"
      type="button"
      {...props}
      className={cn(
        'inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 disabled:no-underline disabled:opacity-60',
        className,
      )}
    />
  );
}
