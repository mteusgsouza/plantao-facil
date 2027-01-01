'use client';

import type { ComponentProps } from 'react';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth/emailAuth';
import { requestPasswordCode, verifyRecoveryCode } from '@/lib/auth/emailApi';
import { signOut } from '@/lib/auth/useAuthProfile';
import { cn } from '@/lib/utils';
import { CodeField, PasswordField } from './AuthFields';
import { AuthScreen, SubmitButton } from './AuthScreen';
import { ResendCode } from './ResendCode';
import { useCodeSubmit } from './useCodeSubmit';

export interface NewPasswordScreenProps extends Omit<ComponentProps<typeof AuthScreen>, 'title' | 'onSubmit'> {
  email: string;
}

export function NewPasswordScreen({ email, onBack, className, ...props }: NewPasswordScreenProps) {
  const f = useCodeSubmit({
    verify: (code) => verifyRecoveryCode(email, code),
    initialPassword: '',
    samePasswordIsOk: false,
  });
  // Depois do código aceito já há sessão: quem desiste sai dela.
  const back = async () => {
    if (f.verified) await signOut();
    onBack?.();
  };
  return (
    <AuthScreen title="Nova senha" {...props} onBack={() => void back()} onSubmit={f.submit} className={cn(className)}>
      <p className="text-sm text-muted-foreground">
        {f.verified ? (
          'Código confirmado. Falta salvar a nova senha.'
        ) : (
          <>
            Se existir uma conta com <strong className="font-semibold break-all text-foreground">{email}</strong>, o
            código chega em instantes. Não chegou? Veja o spam.
          </>
        )}
      </p>
      {f.verified ? null : <CodeField autoFocus value={f.code} onValueChange={f.setCode} error={f.errorFor('code')} />}
      <PasswordField
        label="Nova senha"
        autoComplete="new-password"
        value={f.password}
        onValueChange={f.setPassword}
        hint={`Pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`}
        error={f.errorFor('password')}
      />
      <SubmitButton pending={f.pending}>Salvar e entrar</SubmitButton>
      {f.verified ? null : <ResendCode send={() => requestPasswordCode(email)} />}
    </AuthScreen>
  );
}
