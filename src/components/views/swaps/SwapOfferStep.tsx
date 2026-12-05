import { format } from 'date-fns';
import { Ban, Send } from 'lucide-react';
import type { ComponentProps } from 'react';
import { NegotiationNotice } from '@/components/common/NegotiationNotice';
import { SelectableRow } from '@/components/common/SelectableRow';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { dayLabel, firstName } from '@/lib/format';
import type { Shift, User } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SwapStepTitle } from './SwapStepTitle';

export interface SwapOfferStepProps extends Omit<ComponentProps<'section'>, 'children' | 'onSubmit'> {
  target: User;
  weeks: [string, Shift[]][];
  offered: string[];
  noCounter: boolean;
  message: string;
  summary: string;
  canSend: boolean;
  onToggleOffer: (id: string, on: boolean) => void;
  onToggleNoCounter: (on: boolean) => void;
  onMessageChange: (m: string) => void;
  onSend: () => void;
}

function WeekList({
  weeks,
  offered,
  onToggle,
}: {
  weeks: [string, Shift[]][];
  offered: string[];
  onToggle: (id: string, on: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      {weeks.map(([key, list]) => (
        <div key={key}>
          <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase num">
            Semana de {format(new Date(key + 'T12:00:00'), 'dd/MM')}
          </div>
          <ul className="space-y-1.5">
            {list.map((c) => (
              <li key={c.id}>
                <SelectableRow
                  checked={offered.includes(c.id)}
                  onCheckedChange={(v) => onToggle(c.id, v)}
                  title={dayLabel(c.startsAt)}
                  classNames={{ title: 'num' }}
                  meta={<ShiftChip shift={c} label="time" />}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Passo 3: o que ofereço em troca, mensagem, resumo e envio. */
export function SwapOfferStep({
  target,
  weeks,
  offered,
  noCounter,
  message,
  summary,
  canSend,
  onToggleOffer,
  onToggleNoCounter,
  onMessageChange,
  onSend,
  className,
  ...props
}: SwapOfferStepProps) {
  const name = firstName(target.name);
  return (
    <section data-slot="swap-offer-step" {...props} className={cn(className)}>
      <SwapStepTitle n={3}>O que ofereço em troca</SwapStepTitle>
      <p className="mb-2 text-sm text-muted-foreground">
        Plantões de {name} em que você está livre. Marque quantos quiser; a pessoa escolhe um.
      </p>
      {weeks.length === 0 ? (
        <p className="mb-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          {name} não tem datas neste mês que você consiga cobrir. Você pode pedir só cobertura.
        </p>
      ) : (
        <WeekList weeks={weeks} offered={offered} onToggle={onToggleOffer} />
      )}
      <SelectableRow
        className="mt-3 border-dashed"
        checked={noCounter}
        onCheckedChange={onToggleNoCounter}
        media={<Ban className="size-4 text-muted-foreground" aria-hidden />}
        title="Sem contrapartida (só cobertura)"
      />
      <Textarea
        className="mt-3"
        rows={3}
        value={message}
        onChange={(e) => onMessageChange(e.target.value)}
        placeholder="Mensagem para a pessoa (obrigatória)"
        aria-label="Mensagem"
      />
      <NegotiationNotice name={name} className="mt-3" />
      <div className="mt-3 rounded-xl border bg-muted/40 p-3">
        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Resumo</div>
        <p className="mt-1 text-sm">
          {canSend ? summary : 'Marque ao menos uma data (ou "Sem contrapartida") e escreva uma mensagem.'}
        </p>
      </div>
      <Button className="mt-3 h-11 w-full" disabled={!canSend} onClick={onSend}>
        <Send /> Enviar pedido
      </Button>
    </section>
  );
}
