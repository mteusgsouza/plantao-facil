'use client';

import type { ComponentProps } from 'react';
import { Info, Pencil } from 'lucide-react';
import type { Group, SchedulePattern } from '@/lib/types';
import { cn } from '@/lib/utils';
import type { PreviewResult } from './computePreview';
import { SchedulePreview } from './SchedulePreview';
import type { StepId } from './wizardModel';
import type { ReviewRow } from './wizardReview';

export interface StepReviewProps extends ComponentProps<'div'> {
  summaryLine: string;
  rows: ReviewRow[];
  onEdit: (step: StepId) => void;
  preview: PreviewResult | null;
  group: Group;
  pattern: SchedulePattern;
  now: Date;
  /** Nome do grupo cuja escala atual será substituída (se houver). */
  replacesIn?: string;
  /** Aplica na hora (gerente) em vez de virar pedido: muda o texto do aviso de substituição. */
  direct?: boolean;
  /** Há trocas registradas de hoje em diante na escala que será mudada: elas continuam (P-02). */
  keepsSwaps?: boolean;
}

function ReviewLine({ row, onEdit }: { row: ReviewRow; onEdit: (step: StepId) => void }) {
  const body = (
    <>
      <span className="w-24 shrink-0 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {row.label}
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium num">{row.value}</span>
      {row.step ? <Pencil className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
    </>
  );
  const step = row.step;
  if (!step) return <div className="flex min-h-11 items-center gap-3 px-3 py-2">{body}</div>;
  return (
    <button
      type="button"
      aria-label={`${row.label}: ${row.value}. Alterar`}
      onClick={() => onEdit(step)}
      className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {body}
    </button>
  );
}

/** Escala de grupo que bate com a escala pessoal (P-09): não bloqueia; a pessoa tira a pessoal depois. */
function PersonalOverlapNote({ overlap }: { overlap: PreviewResult['personalOverlap'] }) {
  if (!overlap.count) return null;
  const names = overlap.names.join(' e ') || 'sua escala pessoal';
  const n = overlap.count;
  return (
    <p data-slot="personal-overlap-note" className="flex items-start gap-2 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      {`Bate com a escala pessoal ${names} em ${n} ${n === 1 ? 'dia' : 'dias'}. Ela continua valendo até o gerente aprovar; depois você pode tirar os próximos plantões dela com um toque.`}
    </p>
  );
}

/** Passo final: resumo editável, prévia de qualquer mês e avisos de colisão. */
export function StepReview({
  summaryLine,
  rows,
  onEdit,
  preview,
  group,
  pattern,
  now,
  replacesIn,
  direct = true,
  keepsSwaps = false,
  className,
  ...props
}: StepReviewProps) {
  return (
    <div data-slot="step-review" {...props} className={cn('space-y-4', className)}>
      <div className="rounded-xl border bg-card">
        <p className="border-b px-3 py-2.5 text-sm font-semibold num">{summaryLine}</p>
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.label}>
              <ReviewLine row={r} onEdit={onEdit} />
            </li>
          ))}
        </ul>
      </div>
      {preview ? <SchedulePreview preview={preview} group={group} pattern={pattern} now={now} /> : null}
      {preview ? <PersonalOverlapNote overlap={preview.personalOverlap} /> : null}
      {replacesIn ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {direct
            ? `Seus próximos plantões em ${replacesIn} passam a ser estes. Os que já passaram ficam como estão.${keepsSwaps ? ' As trocas que você já registrou continuam: confira se ainda valem.' : ''}`
            : `Se o gerente aprovar, sua escala atual em ${replacesIn} é substituída e os plantões futuros dela são trocados pelos novos. Até lá, nada muda.`}
        </p>
      ) : null}
    </div>
  );
}
