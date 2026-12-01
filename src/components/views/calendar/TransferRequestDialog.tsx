'use client';

import { Ban, Send } from 'lucide-react';
import { NegotiationNotice } from '@/components/common/NegotiationNotice';
import { SelectableRow } from '@/components/common/SelectableRow';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { dayLabel, firstName, shiftWhen } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { noticeLabel } from '@/lib/schedule/transfers';
import { cn } from '@/lib/utils';
import { useTransferRequest, type TransferRequestTarget } from './useTransferRequest';

export interface TransferRequestDialogProps extends TransferRequestTarget {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

const COPY = {
  undo: {
    title: 'Desfazer troca',
    hint: 'Os dois plantões da troca voltam ao estado anterior se a outra pessoa aceitar.',
    placeholder: 'Explique por que quer desfazer a troca e o que já combinaram.',
  },
  return: {
    title: 'Pedir plantão de volta',
    hint: 'Quem está com o plantão hoje decide. O plantão que você recebeu antes não muda.',
    placeholder: 'Explique por que quer o plantão de volta e o que já combinaram.',
  },
} as const;

/** Pedido de desfazer troca / pedir de volta: aviso de negociação, mensagem obrigatória e (devolução) contrapartida. */
export function TransferRequestDialog({ open, onOpenChange, className, ...target }: TransferRequestDialogProps) {
  const { now } = useMockStore();
  const r = useTransferRequest(target, () => onOpenChange(false));
  const name = firstName(r.other?.name ?? 'a pessoa');
  const copy = COPY[target.mode];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="transfer-request-dialog" className={cn('max-h-[90dvh] overflow-y-auto', className)}>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            <span className="num">{shiftWhen(target.shift)}</span> · {noticeLabel(target.shift.startsAt, now)} para o
            plantão. {copy.hint}
          </DialogDescription>
        </DialogHeader>
        <NegotiationNotice name={name} />
        {r.needsOffer ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">O que você oferece a {name} em troca</p>
            {r.candidates.map((c) => (
              <SelectableRow
                key={c.id}
                checked={r.offered.includes(c.id)}
                onCheckedChange={(v) => r.toggleOffer(c.id, v)}
                title={dayLabel(c.startsAt)}
                classNames={{ title: 'num' }}
                meta={<ShiftChip shift={c} label="time" />}
              />
            ))}
            <SelectableRow
              className="border-dashed"
              checked={r.noCounter}
              onCheckedChange={r.toggleNoCounter}
              media={<Ban className="size-4 text-muted-foreground" aria-hidden />}
              title="Sem contrapartida"
            />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="transfer-message" className="text-sm font-medium">
            Mensagem para {name} <span className="font-normal text-muted-foreground">(obrigatória)</span>
          </label>
          <Textarea
            id="transfer-message"
            rows={3}
            value={r.message}
            onChange={(e) => r.setMessage(e.target.value)}
            placeholder={copy.placeholder}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button className="h-11" disabled={!r.canSend} onClick={r.send}>
            <Send /> Enviar pedido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
