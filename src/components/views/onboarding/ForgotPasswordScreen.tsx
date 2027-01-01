'use client';

import type { ComponentProps } from 'react';
import { authErrorMessage, emailError, normalizeEmail } from '@/lib/auth/emailAuth';
import { requestPasswordCode } from '@/lib/auth/emailApi';
import { cn } from '@/lib/utils';
import { EmailField } from './AuthFields';
import { AuthScreen, SubmitButton } from './AuthScreen';
import { useAuthSubmit } from './useAuthSubmit';

export interface ForgotPasswordScreenProps extends Omit<ComponentProps<typeof AuthScreen>, 'title' | 'onSubmit'> {
  email: string;
  onEmailChange: (email: string) => void;
  onCodeSent: () => void;
}

export function ForgotPasswordScreen({
  email,
  onEmailChange,
  onCodeSent,
  className,
  ...props
}: ForgotPasswordScreenProps) {
  const { pending, errorFor, run } = useAuthSubmit<'email'>();
  const submit = () =>
    run('email', async () => {
      const invalid = emailError(email);
      if (invalid) return { field: 'email', message: invalid };
      const error = await requestPasswordCode(normalizeEmail(email));
      if (error) return { field: 'email', message: authErrorMessage(error) };
      onCodeSent();
      return null;
    });

  return (
    <AuthScreen title="Esqueci a senha" {...props} onSubmit={() => void submit()} className={cn(className)}>
      <p className="text-sm text-muted-foreground">
        Enviamos um código para você criar uma senha nova. Vale também para quem sempre entrou com o Google.
      </p>
      <EmailField autoFocus value={email} onValueChange={onEmailChange} error={errorFor('email')} />
      <SubmitButton pending={pending}>Enviar código</SubmitButton>
    </AuthScreen>
  );
}
