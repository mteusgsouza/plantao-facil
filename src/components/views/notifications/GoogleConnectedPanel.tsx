'use client';

import { RefreshCw } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { lastSyncLabel, scopeGranted, SCOPE_IMPORT, type GoogleIntegrationRow } from '@/lib/google/integration';
import { now } from '@/lib/clock';
import { cn } from '@/lib/utils';

export interface GoogleConnectedPanelProps extends Omit<ComponentProps<'div'>, 'children'> {
  row: GoogleIntegrationRow;
  busy: boolean;
  onSync: () => void;
  onDisconnect: () => void;
}

/** Integração ligada: o que enviar e trazer, última sincronização, "Sincronizar agora" e "Desconectar". */
export function GoogleConnectedPanel({
  row,
  busy,
  onSync,
  onDisconnect,
  className,
  ...props
}: GoogleConnectedPanelProps) {
  const reading = scopeGranted(row, SCOPE_IMPORT);
  return (
    <div data-slot="google-connected-panel" data-reading={reading} {...props} className={cn('pb-3', className)}>
      <p className="mt-1 text-sm">Conectado: seus eventos do Google aparecem na Agenda pessoal, só para você.</p>
      <p className="mt-1 text-xs text-muted-foreground">
        O app só lê título, horário e dia inteiro da sua agenda principal. Nada é escrito no seu Google.
      </p>
      {row.last_error ? (
        <p data-slot="google-warning" role="alert" className="tone-warn mt-2 rounded-lg border p-3 text-sm">
          {row.last_error}
        </p>
      ) : null}
      <p data-slot="google-last-sync" className="mt-2 text-xs text-muted-foreground">
        {lastSyncLabel(row.last_sync_at, now())}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" disabled={busy} onClick={onSync}>
          <RefreshCw className={cn(busy && 'animate-spin')} aria-hidden /> Sincronizar agora
        </Button>
        <Button variant="ghost" className="h-11 text-destructive" disabled={busy} onClick={onDisconnect}>
          Desconectar
        </Button>
      </div>
    </div>
  );
}
