'use client';

import { RefreshCw } from 'lucide-react';
import type { ComponentProps } from 'react';
import { SettingSwitchRow } from '@/components/common/SettingRow';
import { Button } from '@/components/ui/button';
import {
  lastSyncLabel,
  scopeGranted,
  SCOPE_EXPORT,
  SCOPE_IMPORT,
  type GoogleIntegrationRow,
} from '@/lib/google/integration';
import { now } from '@/lib/clock';
import { cn } from '@/lib/utils';

export interface GoogleConnectedPanelProps extends Omit<ComponentProps<'div'>, 'children'> {
  row: GoogleIntegrationRow;
  busy: boolean;
  onOptions: (opts: { exportEnabled: boolean; importEnabled: boolean }) => void;
  onSync: () => void;
  onDisconnect: () => void;
}

/** Integração ligada: o que enviar e trazer, última sincronização, "Sincronizar agora" e "Desconectar". */
export function GoogleConnectedPanel({
  row,
  busy,
  onOptions,
  onSync,
  onDisconnect,
  className,
  ...props
}: GoogleConnectedPanelProps) {
  const exportOn = row.export_enabled && scopeGranted(row, SCOPE_EXPORT);
  const importOn = row.import_enabled && scopeGranted(row, SCOPE_IMPORT);
  return (
    <div data-slot="google-connected-panel" {...props} className={cn('pb-3', className)}>
      <div className="divide-y">
        <SettingSwitchRow
          title="Enviar meus plantões ao Google"
          description="Fica numa agenda separada chamada Plantões, com lembrete. O app não mexe nas suas outras agendas."
          checked={exportOn}
          disabled={busy}
          onCheckedChange={(v) => onOptions({ exportEnabled: v, importEnabled: row.import_enabled })}
        />
        <SettingSwitchRow
          title="Trazer meus eventos do Google"
          description="Aparecem na sua agenda pessoal, só para você. O app só avisa quando baterem com um plantão."
          checked={importOn}
          disabled={busy}
          onCheckedChange={(v) => onOptions({ exportEnabled: row.export_enabled, importEnabled: v })}
        />
      </div>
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
