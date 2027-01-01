'use client';

import { useState, type ComponentProps } from 'react';
import { authErrorMessage, emailError, normalizeEmail } from '@/lib/auth/emailAuth';
import { finishLogin, resendSignUpCode, signInWithEmail } from '@/lib/auth/emailApi';
import { cn } from '@/lib/utils';
import { EmailField, PasswordField } from './AuthFields';
import { AuthScreen, SubmitButton, TextButton } from './AuthScreen';
import { useAuthSubmit } from './useAuthSubmit';

export interface EmailSignInScreenProps extends Omit<ComponentProps<typeof AuthScreen>, 'title' | 'onSubmit'> {
  email: string;
  onEmailChange: (email: string) => void;
  onForgot: () => void;
  onSignUp: () => void;
  /** Conta ainda sem o e-mail confirmado: já pedimos outro código. */
  onUnconfirmed: (password: string, sendError?: string) => void;
}

export function EmailSignInScreen({
  email,
  onEmailChange,
  onForgot,
  onSignUp,
  onUnconfirmed,
  className,
  ...props
}: EmailSignInScreenProps) {
  const [password, setPassword] = useState('');
  const { pending, errorFor, run } = useAuthSubmit<'email' | 'password'>();

  const submit = () =>
    run('password', async () => {
      const invalid = emailError(email);
      if (invalid) return { field: 'email', message: invalid };
      if (!password) return { field: 'password', message: 'Digite sua senha.' };
      const address = normalizeEmail(email);
      const error = await signInWithEmail(address, password);
      if (error?.code === 'email_not_confirmed') {
        const sent = await resendSignUpCode(address);
        onUnconfirmed(password, sent ? authErrorMessage(sent) : undefined);
        return null;
      }
      if (error) return { field: 'password', message: authErrorMessage(error) };
      await finishLogin();
      return null;
    });

  return (
    <AuthScreen title="Entrar com e-mail" {...props} onSubmit={() => void submit()} className={cn(className)}>
      <EmailField autoFocus value={email} onValueChange={onEmailChange} error={errorFor('email')} />
      <PasswordField
        autoComplete="current-password"
        value={password}
        onValueChange={setPassword}
        error={errorFor('password')}
      />
      <TextButton onClick={onForgot}>Esqueci a senha</TextButton>
      <SubmitButton pending={pending}>Entrar</SubmitButton>
      <p className="text-center">
        <TextButton onClick={onSignUp}>Criar conta</TextButton>
      </p>
    </AuthScreen>
  );
}
