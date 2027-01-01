'use client';

import type { ComponentProps } from 'react';
import { resendSignUpCode, verifySignUpCode } from '@/lib/auth/emailApi';
import { cn } from '@/lib/utils';
import { CodeField, PasswordField } from './AuthFields';
import { AuthScreen, SubmitButton, TextButton } from './AuthScreen';
import { ResendCode } from './ResendCode';
import { useCodeSubmit } from './useCodeSubmit';

export interface ConfirmEmailScreenProps extends Omit<ComponentProps<typeof AuthScreen>, 'title' | 'onSubmit'> {
  email: string;
  /** Senha digitada por quem está confirmando: é gravada de novo depois do código (A-27). */
  password: string;
  sendError?: string;
  onForgot: () => void;
}

export function ConfirmEmailScreen({
  email,
  password,
  sendError,
  onForgot,
  onBack,
  className,
  ...props
}: ConfirmEmailScreenProps) {
  const f = useCodeSubmit({
    verify: (code) => verifySignUpCode(email, code),
    initialPassword: password,
    samePasswordIsOk: true,
  });
  return (
    <AuthScreen
      title="Confirme seu e-mail"
      {...props}
      onBack={f.verified ? undefined : onBack}
      onSubmit={f.submit}
      className={cn(className)}
    >
      {f.verified ? (
        <>
          <p className="text-sm text-muted-foreground">E-mail confirmado. Falta salvar sua senha.</p>
          <PasswordField
            autoFocus
            autoComplete="new-password"
            value={f.password}
            onValueChange={f.setPassword}
            error={f.errorFor('password')}
          />
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Confira o e-mail <strong className="font-semibold break-all text-foreground">{email}</strong> e digite o
            código.
          </p>
          <CodeField autoFocus value={f.code} onValueChange={f.setCode} error={f.errorFor('code')} />
        </>
      )}
      <SubmitButton pending={f.pending}>{f.verified ? 'Salvar senha e entrar' : 'Confirmar'}</SubmitButton>
      {f.verified ? null : (
        <>
          <ResendCode send={() => resendSignUpCode(email)} initialError={sendError} />
          <p data-slot="confirm-email-help" className="text-center text-xs text-balance text-muted-foreground">
            Não chegou? Veja o spam. Se você já tem conta, entre com o Google ou use Esqueci a senha.
          </p>
          <p className="text-center">
            <TextButton onClick={onForgot}>Esqueci a senha</TextButton>
          </p>
        </>
      )}
    </AuthScreen>
  );
}
