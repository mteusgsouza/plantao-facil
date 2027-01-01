'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import { authErrorMessage, RESEND_WAIT_SECONDS, type AuthFailure } from '@/lib/auth/emailAuth';
import { cn } from '@/lib/utils';
import { TextButton } from './AuthScreen';

export interface ResendCodeProps extends ComponentProps<'div'> {
  send: () => Promise<AuthFailure | null>;
  /** Erro de um envio feito antes de a tela abrir. */
  initialError?: string;
}

/** "Reenviar código", com contagem regressiva entre os envios. */
export function ResendCode({ send, initialError, className, ...props }: ResendCodeProps) {
  const [wait, setWait] = useState(RESEND_WAIT_SECONDS);
  const [note, setNote] = useState({ text: initialError ?? '', failed: !!initialError });

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setWait(RESEND_WAIT_SECONDS);
    setNote({ text: '', failed: false });
    const error = await send();
    setNote(
      error ? { text: authErrorMessage(error), failed: true } : { text: 'Pronto. Confira o e-mail.', failed: false },
    );
  };

  return (
    <div data-slot="resend-code" {...props} className={cn('text-center', className)}>
      <TextButton disabled={wait > 0} onClick={() => void resend()} className="num">
        {wait > 0 ? `Reenviar código em ${wait} s` : 'Reenviar código'}
      </TextButton>
      {note.text ? (
        <p
          role={note.failed ? 'alert' : 'status'}
          data-state={note.failed ? 'error' : 'ok'}
          className="text-xs text-muted-foreground data-[state=error]:text-destructive"
        >
          {note.text}
        </p>
      ) : null}
    </div>
  );
}
