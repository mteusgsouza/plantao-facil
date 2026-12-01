import { format } from 'date-fns';
import { Ban, Send } from 'lucide-react';
import type { ComponentProps } from 'react';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { firstName } from '@/lib/format';
import type { Shift, User } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SwapStepTitle } from './SwapStepTitle';
import { dayLabel } from './swap-utils';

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
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2 hover:bg-muted/50">
                  <Checkbox checked={offered.includes(c.id)} onCheckedChange={(v) => onToggle(c.id, !!v)} />
                  <span className="flex-1 font-medium num">{dayLabel(c.startsAt)}</span>
                  <ShiftChip shift={c} label="time" />
                </label>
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
      <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-dashed bg-card px-3 py-2">
        <Checkbox checked={noCounter} onCheckedChange={(v) => onToggleNoCounter(!!v)} />
        <Ban className="size-4 text-muted-foreground" aria-hidden />
        <span className="text-sm font-medium">Sem contrapartida (só cobertura)</span>
      </label>
      <Textarea
        className="mt-3"
        rows={3}
        value={message}
        onChange={(e) => onMessageChange(e.target.value)}
        placeholder="Mensagem (opcional)"
        aria-label="Mensagem"
      />
      <div className="mt-4 rounded-xl border bg-muted/40 p-3">
        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Resumo</div>
        <p className="mt-1 text-sm">{canSend ? summary : 'Marque ao menos uma data ou escolha "Sem contrapartida".'}</p>
      </div>
      <Button className="mt-3 h-11 w-full" disabled={!canSend} onClick={onSend}>
        <Send /> Enviar pedido
      </Button>
    </section>
  );
}
