'use client';

import { useState } from 'react';
import { verifyThenSetPassword } from '@/lib/auth/codeSteps';
import { authErrorMessage, codeError, newPasswordError, type AuthFailure } from '@/lib/auth/emailAuth';
import { finishLogin, setPassword as savePassword } from '@/lib/auth/emailApi';
import { useAuthSubmit } from './useAuthSubmit';

interface CodeSubmitOptions {
  verify: (code: string) => Promise<AuthFailure | null>;
  initialPassword: string;
  /** Cadastro: a senha já ser essa é sucesso. */
  samePasswordIsOk: boolean;
}

/** Código + senha das telas de confirmação e de nova senha; depois do código aceito, repete só a senha. */
export function useCodeSubmit({ verify, initialPassword, samePasswordIsOk }: CodeSubmitOptions) {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState(initialPassword);
  const [verified, setVerified] = useState(false);
  const { pending, errorFor, run } = useAuthSubmit<'code' | 'password'>();

  const submit = () =>
    run(verified ? 'password' : 'code', async () => {
      const badCode = verified ? null : codeError(code);
      if (badCode) return { field: 'code', message: badCode };
      const weak = newPasswordError(password);
      if (weak) return { field: 'password', message: weak };
      const result = await verifyThenSetPassword({
        verified,
        verify: () => verify(code),
        setPassword: () => savePassword(password),
        samePasswordIsOk,
      });
      setVerified(result.verified);
      if (result.error)
        return { field: result.verified ? 'password' : 'code', message: authErrorMessage(result.error) };
      await finishLogin();
      return null;
    });

  return { code, setCode, password, setPassword, verified, pending, errorFor, submit: () => void submit() };
}
