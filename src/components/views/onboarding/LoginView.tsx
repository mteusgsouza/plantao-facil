import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { BrandOrbit } from './BrandOrbit';
import { GoogleButton } from './GoogleButton';
import { LoginError } from './LoginError';
import { LoginFeatures } from './LoginFeatures';

const LINK = 'font-medium text-foreground underline underline-offset-4';

/** Fundo da tela inteira (inclusive atrás do painel de entrar, que sobe por cima dele no celular). */
function Glows() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-32 -left-32 size-80 rounded-full bg-day-icon/20 blur-3xl" />
      <div className="absolute -top-24 -right-32 size-80 rounded-full bg-night-icon/25 blur-3xl" />
      <div className="absolute inset-0 bg-gradient-to-b from-day-soft/60 via-background to-night-soft/60" />
    </div>
  );
}

function BrandSide() {
  return (
    <section
      data-slot="login-brand"
      className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pt-10 pb-14 md:gap-8 md:p-12"
    >
      <BrandOrbit className="md:size-56" />
      <div className="space-y-2 text-center">
        <p className="font-display text-3xl font-bold tracking-tight md:text-4xl">Meu Plantão</p>
        <h1 className="mx-auto max-w-xs text-balance text-muted-foreground md:max-w-sm md:text-lg">
          Seus plantões, trocas e folgas num lugar só
        </h1>
      </div>
      <LoginFeatures className="w-full max-w-xs" />
    </section>
  );
}

function SignInSide() {
  return (
    <section
      data-slot="login-signin"
      className={cn(
        // Celular: folha que sobe por cima do fundo (cantos arredondados mostram o degradê, não um corte preto).
        'relative z-10 -mt-8 rounded-t-3xl border-t border-border/60 bg-card/85 px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl',
        'md:mt-0 md:flex md:flex-col md:justify-center md:rounded-none md:border-t-0 md:border-l md:bg-background md:px-16 md:py-12 md:shadow-none md:backdrop-blur-none',
      )}
    >
      <span
        aria-hidden
        data-slot="login-sheet-handle"
        className="mx-auto mb-4 block h-1 w-10 rounded-full bg-muted-foreground/30 md:hidden"
      />
      <div className="mx-auto w-full max-w-sm space-y-5 md:space-y-8">
        <div className="hidden space-y-2 md:block">
          <h2 className="font-display text-3xl font-bold tracking-tight">Boas-vindas</h2>
          <p className="text-muted-foreground">Entre para ver sua escala, pedir trocas e acompanhar o seu grupo.</p>
        </div>
        <div className="space-y-3">
          <LoginError />
          <GoogleButton>Entrar com Google</GoogleButton>
          <p className="text-center text-xs text-muted-foreground">Sem senha. Usamos só seu nome, e-mail e foto.</p>
        </div>
        <p className="text-center text-xs text-balance text-muted-foreground">
          Ao entrar, você concorda com os{' '}
          <Link href="/terms-of-service" className={LINK}>
            Termos de uso
          </Link>{' '}
          e a{' '}
          <Link href="/privacy-policy" className={LINK}>
            Política de privacidade
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

/** Tela de entrada: marca em destaque (logo na órbita dia/noite) e botão de entrar. */
export function LoginView({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      data-slot="login-view"
      {...props}
      className={cn('relative isolate flex min-h-dvh flex-col overflow-x-hidden md:grid md:grid-cols-2', className)}
    >
      <Glows />
      <BrandSide />
      <SignInSide />
    </main>
  );
}
