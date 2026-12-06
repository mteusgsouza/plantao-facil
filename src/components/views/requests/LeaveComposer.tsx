'use client';

import { useSearchParams } from 'next/navigation';
import { CalendarX, Send } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SelectableRow } from '@/components/common/SelectableRow';
import { ShiftLine } from '@/components/shift/ShiftLine';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { groupColorVars } from '@/lib/ui/colors';
import { LEAVE_REASONS, LEAVE_REASON_LABEL } from '@/lib/ui/requestLabels';
import { cn } from '@/lib/utils';
import { useLeaveComposer } from './useLeaveComposer';

const SECTION_TITLE = 'mb-2 font-display text-base font-bold';

/** `/pedidos/folga/nova?shift=<id>`: escolher plantões (um ou mais), motivo e observação. */
export function LeaveComposer({ className, ...props }: ComponentProps<'div'>) {
  const c = useLeaveComposer(useSearchParams().get('shift'));
  if (!c.hydrated) return <PageSkeleton />;
  const names = c.managers.map((m) => m.name).join(', ');

  return (
    <div data-slot="leave-composer" {...props} className={cn('space-y-6 pb-6', className)}>
      <PageHeader title="Pedir folga" subtitle="O gerente do grupo aprova ou recusa" back="/pedidos?tab=folgas" />
      {c.shifts.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="Nenhum plantão disponível"
          description="Você não tem plantões futuros sem pedido em aberto."
        />
      ) : (
        <>
          <section>
            <h2 className={SECTION_TITLE}>Quais plantões?</h2>
            {c.groups.length > 1 ? (
              <SegmentedControl
                variant="chips"
                label="Grupo"
                className="mb-3"
                value={c.groupId ?? ''}
                onChange={c.chooseGroup}
                options={c.groups.map((g) => ({
                  value: g.id,
                  label: g.name,
                  dotColor: groupColorVars(g.color).strong,
                }))}
              />
            ) : null}
            {c.paramInvalid ? (
              <p className="mb-2 rounded-lg border border-warn-border bg-warn-soft p-2 text-sm text-warn-fg">
                Esse plantão não aceita pedido de folga. Escolha outros abaixo.
              </p>
            ) : null}
            <div className="space-y-2" role="group" aria-label="Plantões">
              {c.shifts.slice(0, 30).map((s) => (
                <SelectableRow
                  key={s.id}
                  checked={c.picked.includes(s.id)}
                  onCheckedChange={(on) => c.toggle(s.id, on)}
                  title={<ShiftLine shift={s} className="border-0 bg-transparent p-0" />}
                />
              ))}
            </div>
          </section>
          <section>
            <h2 className={SECTION_TITLE}>Motivo</h2>
            <SegmentedControl
              variant="chips"
              label="Motivo da folga"
              value={c.reason}
              onChange={c.setReason}
              options={LEAVE_REASONS.map((r) => ({ value: r, label: LEAVE_REASON_LABEL[r] }))}
            />
            <FormField label="Observação (opcional)" className="mt-3">
              {(control) => (
                <Textarea
                  {...control}
                  rows={3}
                  value={c.note}
                  onChange={(e) => c.setNote(e.target.value)}
                  placeholder="Ex.: uso de horas do banco"
                />
              )}
            </FormField>
          </section>
          <section className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {c.picked.length
                ? `${c.picked.length} ${c.picked.length === 1 ? 'plantão será enviado' : 'plantões serão enviados'} para aprovação de ${names || 'gerente'}.`
                : 'Marque pelo menos um plantão.'}
            </p>
            <Button className="h-11 w-full" disabled={!c.picked.length} onClick={c.send}>
              <Send aria-hidden /> Enviar pedido
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
