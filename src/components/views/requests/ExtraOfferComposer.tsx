'use client';

import { useSearchParams } from 'next/navigation';
import { CalendarX, Send } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { ExtraSlotRow } from '@/components/common/ExtraSlotRow';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { PersonalConflictNotice } from '@/components/common/PersonalConflictNotice';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { slotKey } from '@/lib/schedule/slots';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { useExtraOfferComposer, type NeedFilter } from './useExtraOfferComposer';

const SECTION_TITLE = 'mb-2 font-display text-base font-bold';

/** `/pedidos/extra/nova?date=`: o membro escolhe dias/turnos livres para oferecer ao gerente. */
export function ExtraOfferComposer({ className, ...props }: ComponentProps<'div'>) {
  const c = useExtraOfferComposer(useSearchParams().get('date'));
  if (!c.hydrated) return <PageSkeleton />;
  const names = c.managers.map((m) => m.name).join(', ');

  return (
    <div data-slot="extra-offer-composer" {...props} className={cn('space-y-6 pb-6', className)}>
      <PageHeader
        title="Quero fazer extra"
        subtitle="Ofereça turnos em que você está livre"
        back="/pedidos?tab=extras"
      />
      <section>
        {c.groups.length > 1 ? (
          <>
            <h2 className={SECTION_TITLE}>Grupo</h2>
            <SegmentedControl
              variant="chips"
              label="Grupo"
              className="mb-4"
              value={c.groupId}
              onChange={c.chooseGroup}
              options={c.groups.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong }))}
            />
          </>
        ) : null}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">Dias e turnos livres (30 dias)</h2>
          <SegmentedControl<NeedFilter>
            variant="compact"
            label="Filtro de turnos"
            value={c.filter}
            onChange={c.setFilter}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'needs', label: `Precisam de gente (${c.needCount})` },
            ]}
          />
        </div>
        {c.options.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="Nenhum turno livre"
            description="Não há turnos livres neste filtro nos próximos 30 dias."
          />
        ) : (
          <div className="space-y-2" role="group" aria-label="Turnos livres">
            {c.options.map((o) => (
              <ExtraSlotRow
                key={slotKey(o)}
                slot={o}
                need={o.need}
                double={o.double}
                checked={c.keys.includes(slotKey(o))}
                onCheckedChange={(on) => c.toggle(slotKey(o), on)}
              />
            ))}
          </div>
        )}
      </section>
      <section className="space-y-3">
        <FormField label="Observação (opcional)">
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              value={c.note}
              onChange={(e) => c.setNote(e.target.value)}
              placeholder="Ex.: prefiro noturnos"
            />
          )}
        </FormField>
        <p className="text-sm text-muted-foreground">
          {c.keys.length
            ? `${c.keys.length} ${c.keys.length === 1 ? 'turno será enviado' : 'turnos serão enviados'} para aprovação de ${names || 'gerente'}.`
            : 'Marque pelo menos um turno.'}
        </p>
        <PersonalConflictNotice events={c.personalConflicts} action="enviar" />
        <Button className="h-11 w-full" disabled={!c.keys.length} onClick={() => void c.send()}>
          <Send aria-hidden /> Enviar oferta
        </Button>
      </section>
    </div>
  );
}
