import { Moon, Sun } from 'lucide-react';
import { GoogleButton } from '@/components/views/onboarding/GoogleButton';
import { HeroIllustration } from '@/components/views/onboarding/HeroIllustration';

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-day-soft via-background to-night-soft p-6 md:p-12">
        <Brand />
        <div className="mx-auto my-6 w-full max-w-xs md:max-w-md">
          <HeroIllustration className="h-auto w-full drop-shadow-sm" />
        </div>
        <p className="hidden max-w-sm text-sm text-muted-foreground md:block">
          Escalas 12x36, 24x72 e outras, trocas entre colegas e lotação do grupo, sem planilha nem grupo de mensagem.
        </p>
      </section>

      <section className="flex flex-col justify-center px-6 py-10 md:px-16">
        <div className="mx-auto w-full max-w-sm space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-day-fg">
              <Sun className="size-5" aria-hidden />
              <Moon className="size-5 text-night-fg" aria-hidden />
            </div>
            <h1 className="font-display text-3xl leading-tight font-bold tracking-tight md:text-4xl">
              Seus plantões, trocas e folgas num lugar só
            </h1>
            <p className="text-muted-foreground">Entre para ver sua escala, pedir trocas e acompanhar o seu grupo.</p>
          </div>

          <div className="space-y-3">
            <GoogleButton href="/onboarding">Entrar com Google</GoogleButton>
            <p className="text-center text-xs text-muted-foreground">Sem senha. Usamos só seu nome, e-mail e foto.</p>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Ao entrar, você concorda com os{' '}
            <a href="#termos" className="font-medium text-foreground underline underline-offset-4">
              Termos de uso
            </a>{' '}
            e a{' '}
            <a href="#privacidade" className="font-medium text-foreground underline underline-offset-4">
              Política de privacidade
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Sun className="-mr-0.5 size-4" aria-hidden />
        <Moon className="-ml-0.5 size-4" aria-hidden />
      </span>
      <span className="font-display text-2xl font-bold tracking-tight">Escala</span>
    </div>
  );
}
