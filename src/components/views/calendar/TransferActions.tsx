'use client';

import Link from 'next/link';
import { CornerUpLeft, Undo2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { firstName } from '@/lib/format';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { swapKind, transferOptions, type Eligibility } from '@/lib/schedule/transfers';
import type { Shift } from '@/lib/types';
import { SWAP_KIND_LABEL } from '@/lib/ui/transferLabels';
import { cn } from '@/lib/utils';
import { TransferRequestDialog } from './TransferRequestDialog';

export interface TransferActionsProps extends Omit<ComponentProps<'section'>, 'children'> {
  shift: Shift;
}

/** Explicação quando o botão está desabilitado por falta de antecedência. */
function Reason({ eligibility, name }: { eligibility: Eligibility; name: string }) {
  if (eligibility.reason !== 'notice') return null;
  return (
    <p data-slot="transfer-reason" className="text-xs text-muted-foreground">
      Faltam menos de {eligibility.minHours}h — fale diretamente com {name} e com a gerência.
    </p>
  );
}

function ActionButton({
  eligibility,
  name,
  icon: Icon,
  label,
  onClick,
}: {
  eligibility: Eligibility;
  name: string;
  icon: typeof Undo2;
  label: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="outline" className="h-11" disabled={!eligibility.ok} onClick={onClick}>
        <Icon aria-hidden /> {label}
      </Button>
      <Reason eligibility={eligibility} name={name} />
    </div>
  );
}

/** Desfazer troca / pedir de volta no detalhe do plantão (só para quem está na cadeia). Some se nada se aplica. */
export function TransferActions({ shift, className, ...props }: TransferActionsProps) {
  const { state, now, currentUserId } = useMockStore();
  const [mode, setMode] = useState<'undo' | 'return' | null>(null);
  const opts = transferOptions(state, shift, currentUserId, now);
  const undo = opts.undo && opts.undo.eligibility.reason !== 'started' ? opts.undo : undefined;
  const ret = opts.ret && opts.ret.eligibility.reason !== 'started' ? opts.ret : undefined;
  if (!undo && !ret && !opts.pending) return null;

  const nameOf = (id: string) => firstName(userById(state, id)?.name ?? 'a pessoa');
  const close = () => setMode(null);
  return (
    <section data-slot="transfer-actions" {...props} className={cn('rounded-xl border bg-card p-4', className)}>
      <h2 className="font-display text-base font-semibold">Alterar esta troca</h2>
      <p className="mt-1 text-xs text-muted-foreground">Combine com antecedência: a outra pessoa precisa aceitar.</p>
      {opts.pending ? (
        <p className="mt-2 text-sm">
          {SWAP_KIND_LABEL[swapKind(opts.pending)]} em andamento.{' '}
          <Link href="/pedidos?tab=trocas" className="font-medium underline underline-offset-2">
            Ver pedidos
          </Link>
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {undo ? (
            <ActionButton
              eligibility={undo.eligibility}
              name={nameOf(undo.otherId)}
              icon={Undo2}
              label="Desfazer troca"
              onClick={() => setMode('undo')}
            />
          ) : null}
          {ret ? (
            <ActionButton
              eligibility={ret.eligibility}
              name={nameOf(ret.holderId)}
              icon={CornerUpLeft}
              label="Pedir de volta"
              onClick={() => setMode('return')}
            />
          ) : null}
        </div>
      )}
      {mode === 'undo' && undo ? (
        <TransferRequestDialog
          open
          mode="undo"
          shift={shift}
          swapId={undo.swapId}
          otherId={undo.otherId}
          onOpenChange={close}
        />
      ) : null}
      {mode === 'return' && ret ? (
        <TransferRequestDialog open mode="return" shift={shift} otherId={ret.holderId} onOpenChange={close} />
      ) : null}
    </section>
  );
}
