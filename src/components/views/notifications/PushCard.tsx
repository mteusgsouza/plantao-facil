'use client';

import { BellRing, Smartphone } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { usePushState } from '@/lib/notifications/usePushState';
import { cn } from '@/lib/utils';

export type PushCardProps = Omit<ComponentProps<'section'>, 'children'>;

const INSTALL_STEPS =
  'No iPhone, os avisos só funcionam com o Meu Plantão na Tela de Início (iOS 16.4 ou mais novo). Abra o app no Safari, ' +
  'toque em Compartilhar, depois em "Adicionar à Tela de Início", abra o Meu Plantão pelo ícone e volte aqui.';

/** Liga e desliga os avisos (Web Push) neste aparelho, com a explicação do iPhone. */
export function PushCard({ className, ...props }: PushCardProps) {
  const { state, busy, enable, disable } = usePushState();
  const subscribed = state?.subscribed ?? false;
  const denied = state?.permission === 'denied';

  async function toggle() {
    const r = await (subscribed ? disable() : enable());
    if (!r.ok) toast.error(r.error);
    else toast(subscribed ? 'Avisos desligados neste aparelho.' : 'Avisos ligados neste aparelho.');
  }

  return (
    <section
      data-slot="push-card"
      data-state={state === null ? 'loading' : subscribed ? 'on' : 'off'}
      {...props}
      className={cn('rounded-xl border bg-card px-4 py-3', className)}
    >
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <BellRing className="size-4" aria-hidden /> Avisos neste aparelho
      </h2>
      {state?.support === 'needs_install' ? (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
          {INSTALL_STEPS}
        </p>
      ) : state?.support === 'unsupported' ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Este navegador não recebe avisos com o app fechado. Os avisos continuam na tela de Notificações.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Receba plantões, trocas e extras mesmo com o app fechado. O aviso leva só o título e o texto que você já vê
            em Notificações. Dá para desligar quando quiser.
          </p>
          {denied ? (
            <p className="mt-2 text-xs text-muted-foreground">
              As notificações estão bloqueadas neste navegador. Libere nas configurações do navegador para ativar.
            </p>
          ) : null}
          <Button
            variant={subscribed ? 'outline' : 'default'}
            className="mt-3 h-11 w-full sm:w-auto"
            disabled={state === null || busy || denied}
            onClick={toggle}
          >
            {subscribed ? 'Desligar avisos neste aparelho' : 'Ativar avisos neste aparelho'}
          </Button>
        </>
      )}
    </section>
  );
}
