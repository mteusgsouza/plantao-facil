'use client';

import { useState } from 'react';
import { authErrorMessage } from '@/lib/auth/emailAuth';

export interface FieldError<F extends string> {
  field: F;
  message: string;
}

/**
 * Estado de envio das telas de e-mail. A tarefa devolve o erro (e o campo dele) ou `null`; no sucesso o botão segue
 * desativado, porque a tela troca ou o navegador sai da página.
 */
export function useAuthSubmit<F extends string>() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<FieldError<F> | null>(null);
  const run = async (fallback: F, task: () => Promise<FieldError<F> | null>) => {
    if (pending) return;
    setPending(true);
    setError(null);
    let failure: FieldError<F> | null;
    try {
      failure = await task();
    } catch (e) {
      failure = { field: fallback, message: authErrorMessage({ name: e instanceof Error ? e.name : undefined }) };
    }
    if (!failure) return;
    setError(failure);
    setPending(false);
  };
  const errorFor = (field: F) => (error?.field === field ? error.message : undefined);
  return { pending, errorFor, run };
}
