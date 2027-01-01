'use client';

import { useState, type ComponentProps } from 'react';
import { Ban, CheckCircle2, ChevronDown, Info, TriangleAlert } from 'lucide-react';
import { whereLabel } from '@/lib/schedule/placeLabel';
import { cn } from '@/lib/utils';
import { conflictLine, type PreviewConflict } from './computePreview';
import { doubleDayLabel, doubleSummaryText, type DoubleSummaryItem } from './doubleSummary';

export interface OverlapAlertProps extends ComponentProps<'div'> {
  overlaps: PreviewConflict[];
  /** Impede salvar (escala de grupo); senão é só aviso (escala pessoal, P-09). */
  blocked: boolean;
}

/** Sobreposição real com plantões existentes: bloqueia a escala de grupo; na pessoal só avisa. */
export function OverlapAlert({ overlaps, blocked, className, ...props }: OverlapAlertProps) {
  const Icon = blocked ? Ban : TriangleAlert;
  const where = whereLabel(overlaps.map((c) => ({ name: c.otherGroup ?? '', personal: c.otherPersonal })));
  return (
    <div
      data-slot="overlap-alert"
      data-blocked={blocked ? '' : undefined}
      role={blocked ? 'alert' : 'status'}
      {...props}
      className={cn('rounded-xl border p-3 text-sm', blocked ? 'tone-critical' : 'tone-warn', className)}
    >
      <p className="flex items-start gap-2 font-semibold">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {overlaps.length === 1 ? 'Em 1 dia' : `Em ${overlaps.length} dias`} essa escala bate no mesmo horário de
          plantões que você já tem {where}
        </span>
      </p>
      <p className="mt-1 pl-6">
        {blocked
          ? 'O Meu Plantão não guarda dois plantões de grupo no mesmo horário. Por isso não dá para salvar assim.'
          : 'Dá para salvar mesmo assim e acertar depois em Minhas escalas. Até lá, esses dias ficam com dois plantões no calendário.'}
      </p>
      <ul className="mt-2 max-h-44 space-y-1 overflow-auto pl-6 num">
        {overlaps.map((c) => (
          <li key={c.shift.id}>{conflictLine(c)}</li>
        ))}
      </ul>
      {blocked ? (
        <p className="mt-2 pl-6 font-medium">
          Mude o horário no passo Turno (em “Outro horário”, ex.: 07h30) ou os dias da escala.
        </p>
      ) : null}
    </div>
  );
}

/** Nenhuma coincidência nos próximos dois meses. */
export function AllClearNotice({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="all-clear-notice"
      role="status"
      {...props}
      className={cn('tone-ok flex items-center gap-2 rounded-xl border p-3 text-sm', className)}
    >
      <CheckCircle2 className="size-4 shrink-0" aria-hidden />
      Nenhuma coincidência com outros compromissos nos próximos dois meses.
    </p>
  );
}

export interface SoftWarningsProps extends ComponentProps<'div'> {
  items: PreviewConflict[];
}

/** Compromissos e plantões emendados: informativo, não impede a confirmação. */
export function SoftWarnings({ items, className, ...props }: SoftWarningsProps) {
  const [open, setOpen] = useState(false);
  const n = items.length;
  return (
    <div
      data-slot="soft-warnings"
      data-state={open ? 'open' : 'closed'}
      role="status"
      {...props}
      className={cn('tone-warn rounded-xl border', className)}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-2 p-3 text-left text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Info className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">
          {n === 1 ? '1 dia merece atenção' : `${n} dias merecem atenção`} (compromissos e plantões emendados)
        </span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <p className="px-3 pb-3 text-sm">Isso não impede a confirmação; você pode resolver com uma troca depois.</p>
      {open ? (
        <div className="px-3 pb-3 text-sm">
          <ul className="space-y-1 num">
            {items.map((c) => (
              <li key={c.shift.id}>{conflictLine(c)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function DoubleSummaryRow({ item }: { item: DoubleSummaryItem }) {
  const [open, setOpen] = useState(false);
  return (
    <li data-slot="double-summary-item" data-state={open ? 'open' : 'closed'}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex-1">{doubleSummaryText(item)}</span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? (
        <p className="pb-2 text-xs text-muted-foreground num">{item.doubles.map(doubleDayLabel).join(' · ')}</p>
      ) : null}
    </li>
  );
}

export interface DoubleSummaryProps extends ComponentProps<'div'> {
  items: DoubleSummaryItem[];
}

/** Plantões emendados entre grupos (rotina de quem trabalha em mais de um hospital): resumo neutro, sem alarme. */
export function DoubleSummary({ items, className, ...props }: DoubleSummaryProps) {
  if (items.length === 0) return null;
  return (
    <div data-slot="double-summary" {...props} className={cn('rounded-xl border bg-muted/40 px-3 py-2', className)}>
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Info className="size-4 shrink-0" aria-hidden />
        Plantões emendados com suas outras escalas
      </p>
      <ul className="divide-y">
        {items.map((i) => (
          <DoubleSummaryRow key={i.key} item={i} />
        ))}
      </ul>
    </div>
  );
}
