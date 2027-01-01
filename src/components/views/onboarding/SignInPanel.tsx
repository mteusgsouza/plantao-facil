'use client';

import { Mail } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { normalizeEmail } from '@/lib/auth/emailAuth';
import { cn } from '@/lib/utils';
import { ConfirmEmailScreen } from './ConfirmEmailScreen';
import { EmailSignInScreen } from './EmailSignInScreen';
import { EmailSignUpScreen } from './EmailSignUpScreen';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { GoogleButton } from './GoogleButton';
import { LoginError } from './LoginError';
import { NewPasswordScreen } from './NewPasswordScreen';

type Screen =
  | { name: 'start' | 'signIn' | 'signUp' | 'forgot' | 'reset' }
  | { name: 'confirm'; password: string; sendError?: string };

function StartScreen({ onEmail, className, ...props }: ComponentProps<'div'> & { onEmail: () => void }) {
  return (
    <div data-slot="sign-in-start" {...props} className={cn('space-y-3', className)}>
      <LoginError />
      <GoogleButton>Entrar com Google</GoogleButton>
      <p className="text-center text-xs text-muted-foreground">
        Com o Google não precisa de senha. Usamos só seu nome, e-mail e foto.
      </p>
      <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        ou
      </p>
      <Button type="button" variant="outline" className="h-12 w-full gap-3 rounded-xl text-base" onClick={onEmail}>
        <Mail className="size-5" aria-hidden />
        Entrar com e-mail
      </Button>
    </div>
  );
}

/** Formas de entrar, na mesma rota: Google ou e-mail e senha (A-27). E-mail e senha ficam só na memória. */
export function SignInPanel({ className, ...props }: ComponentProps<'div'>) {
  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [email, setEmail] = useState('');
  const go = (name: 'start' | 'signIn' | 'signUp' | 'forgot' | 'reset') => () => setScreen({ name });
  const confirm = (password: string, sendError?: string) => setScreen({ name: 'confirm', password, sendError });
  const address = normalizeEmail(email);

  const content = () => {
    switch (screen.name) {
      case 'start':
        return <StartScreen onEmail={go('signIn')} />;
      case 'signIn':
        return (
          <EmailSignInScreen
            email={email}
            onEmailChange={setEmail}
            onBack={go('start')}
            onForgot={go('forgot')}
            onSignUp={go('signUp')}
            onUnconfirmed={confirm}
          />
        );
      case 'signUp':
        return <EmailSignUpScreen email={email} onEmailChange={setEmail} onBack={go('signIn')} onCodeSent={confirm} />;
      case 'confirm':
        return (
          <ConfirmEmailScreen
            email={address}
            password={screen.password}
            sendError={screen.sendError}
            onBack={go('signIn')}
            onForgot={go('forgot')}
          />
        );
      case 'forgot':
        return (
          <ForgotPasswordScreen email={email} onEmailChange={setEmail} onBack={go('signIn')} onCodeSent={go('reset')} />
        );
      case 'reset':
        return <NewPasswordScreen email={address} onBack={go('forgot')} />;
    }
  };

  return (
    <div data-slot="sign-in-panel" data-screen={screen.name} {...props} className={cn(className)}>
      {content()}
    </div>
  );
}
