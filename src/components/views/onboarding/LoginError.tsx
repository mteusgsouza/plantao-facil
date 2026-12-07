'use client';

import { AlertCircle } from 'lucide-react';
import { useSyncExternalStore, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const noop = () => () => {};
/** `?erro=login` vem do `/auth/callback` quando o Google ou o Supabase recusam o login. */
const readError = () => new URLSearchParams(window.location.search).get('erro');

const MESSAGES: Record<string, string> = {
  conta:
    'Você escolheu outra conta do Google ao conectar a agenda, então saímos por segurança. Entre com a conta que você usa no Meu Plantão.',
};
const DEFAULT_MESSAGE =
  'Não deu para entrar com o Google. Tente de novo; se continuar, confira se você está usando a conta certa.';

/** Aviso na tela de entrada quando a volta do login falhou. Não aparece sem `?erro=`. */
export function LoginError({ className, ...props }: ComponentProps<'p'>) {
  const erro = useSyncExternalStore(noop, readError, () => null);
  if (!erro) return null;
  return (
    <p
      data-slot="login-error"
      role="alert"
      {...props}
      className={cn('tone-critical flex items-start gap-2 rounded-xl border p-3 text-sm', className)}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {MESSAGES[erro] ?? DEFAULT_MESSAGE}
    </p>
  );
}
