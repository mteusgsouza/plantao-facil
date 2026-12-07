'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type ComponentProps } from 'react';
import { GoogleLogo } from '@/components/common/GoogleLogo';
import { Button } from '@/components/ui/button';
import { googleState } from '@/lib/google/integration';
import { useGoogleIntegration } from '@/lib/google/useGoogleIntegration';
import { cn } from '@/lib/utils';
import { GoogleConnectedPanel } from './GoogleConnectedPanel';
import { GoogleDisconnectDialog } from './GoogleDisconnectDialog';

export type GoogleCalendarCardProps = Omit<ComponentProps<'section'>, 'children'>;

/** Google Agenda (V-05): só leitura: conecta, traz os eventos da agenda principal, sincroniza e desconecta. Textos conforme a Política. */
export function GoogleCalendarCard({ className, ...props }: GoogleCalendarCardProps) {
  const g = useGoogleIntegration();
  const [confirming, setConfirming] = useState(false);
  const state = googleState(g.row);
  const connecting = g.busy === 'connect';

  return (
    <section
      data-slot="google-calendar-card"
      data-state={g.loading ? 'loading' : state}
      {...props}
      className={cn('rounded-xl border bg-card px-4', className)}
    >
      <h2 className="pt-3 font-display text-base font-semibold">Google Agenda</h2>
      {g.loading ? (
        <p className="py-4 text-sm text-muted-foreground">Carregando…</p>
      ) : g.row && state === 'on' ? (
        <GoogleConnectedPanel
          row={g.row}
          busy={g.busy !== null}
          onSync={() => void g.syncNow()}
          onDisconnect={() => setConfirming(true)}
        />
      ) : (
        <div className="pb-4">
          {g.row?.last_error ? (
            <p data-slot="google-warning" role="alert" className="tone-warn mt-2 rounded-lg border p-3 text-sm">
              {g.row.last_error}
            </p>
          ) : null}
          <p className="mt-1 text-sm text-muted-foreground">
            Traga os compromissos da sua agenda principal do Google para o Meu Plantão. Eles aparecem na sua Agenda
            pessoal, só para leitura, e o app avisa quando baterem com um plantão. É opcional e você desliga quando
            quiser.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>O app só lê: não escreve, não cria e não apaga nada no seu Google Agenda.</li>
            <li>Lemos só título, horário e se é o dia todo dos eventos da sua agenda principal.</li>
            <li>
              Ninguém do grupo vê seus eventos, nem o gerente.{' '}
              <Link href="/privacy-policy" className="underline underline-offset-2">
                Política de Privacidade
              </Link>
            </li>
          </ul>
          <Button
            variant="outline"
            className="mt-3 h-12 w-full gap-3 rounded-xl"
            disabled={connecting}
            onClick={() => void g.connect()}
          >
            {connecting ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <GoogleLogo />}
            {state === 'off' ? 'Conectar com o Google' : 'Conectar de novo'}
          </Button>
        </div>
      )}
      {confirming ? (
        <GoogleDisconnectDialog
          open
          onOpenChange={setConfirming}
          busy={g.busy === 'disconnect'}
          onConfirm={async () => {
            await g.disconnect();
            setConfirming(false);
          }}
        />
      ) : null}
    </section>
  );
}
