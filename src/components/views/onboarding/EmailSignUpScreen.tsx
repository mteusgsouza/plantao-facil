'use client';

import { useState, type ComponentProps } from 'react';
import {
  authErrorMessage,
  emailError,
  MIN_PASSWORD_LENGTH,
  newPasswordError,
  normalizeEmail,
} from '@/lib/auth/emailAuth';
import { signUpWithEmail } from '@/lib/auth/emailApi';
import { cn } from '@/lib/utils';
import { EmailField, PasswordField } from './AuthFields';
import { AuthScreen, SubmitButton } from './AuthScreen';
import { useAuthSubmit } from './useAuthSubmit';

export interface EmailSignUpScreenProps extends Omit<ComponentProps<typeof AuthScreen>, 'title' | 'onSubmit'> {
  email: string;
  onEmailChange: (email: string) => void;
  onCodeSent: (password: string) => void;
}

export function EmailSignUpScreen({ email, onEmailChange, onCodeSent, className, ...props }: EmailSignUpScreenProps) {
  const [password, setPassword] = useState('');
  const { pending, errorFor, run } = useAuthSubmit<'email' | 'password'>();

  const submit = () =>
    run('email', async () => {
      const invalidEmail = emailError(email);
      if (invalidEmail) return { field: 'email', message: invalidEmail };
      const weak = newPasswordError(password);
      if (weak) return { field: 'password', message: weak };
      const error = await signUpWithEmail(normalizeEmail(email), password);
      if (error) {
        const field = error.code === 'weak_password' ? 'password' : 'email';
        return { field, message: authErrorMessage(error) };
      }
      onCodeSent(password);
      return null;
    });

  return (
    <AuthScreen title="Criar conta" {...props} onSubmit={() => void submit()} className={cn(className)}>
      <EmailField autoFocus value={email} onValueChange={onEmailChange} error={errorFor('email')} />
      <PasswordField
        autoComplete="new-password"
        value={password}
        onValueChange={setPassword}
        hint={`Pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`}
        error={errorFor('password')}
      />
      <SubmitButton pending={pending}>Criar conta</SubmitButton>
    </AuthScreen>
  );
}
