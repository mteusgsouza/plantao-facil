'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { CalendarX, Clock, Moon, Paperclip, Plus, Repeat, Stethoscope, Sun, Ban, Users } from 'lucide-react';
import { useState } from 'react';
import { DoubleBadge, DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button, buttonVariants } from '@/components/ui/button';
import { firstName, formatDayLong, formatRange, periodLabel } from '@/lib/format';
import { groupById, roleIn, shiftById, swapById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor } from '@/lib/schedule/doubles';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { AbsenceDialog } from './AbsenceDialog';
import { ViewSkeleton } from './shared';

export function ShiftDetail() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params?.id ?? ''));
  const { hydrated, state, now, currentUserId } = useMockStore();
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const doubles = useMyDoubles();

  if (!hydrated) return <ViewSkeleton />;
  const shift = shiftById(state, id);
  if (!shift) {
    return (
      <div>
        <PageHeader title="Plantão" back="/calendario" />
        <EmptyState
          icon={CalendarX}
          title="Plantão não encontrado"
          description="Ele pode ter sido removido ou o link está incorreto."
          action={<Link href="/calendario" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>Voltar ao calendário</Link>}
        />
      </div>
    );
  }

  const group = groupById(state, shift.groupId);
  const assignee = userById(state, shift.assignedUserId);
  const original = shift.originalUserId !== shift.assignedUserId ? userById(state, shift.originalUserId) : undefined;
  const Icon = shift.period === 'day' ? Sun : Moon;
  const tone = TONES[PERIOD_TONE[shift.period]];
  const hours = (parseISO(shift.endsAt).getTime() - parseISO(shift.startsAt).getTime()) / 3_600_000;
  const mine = shift.assignedUserId === currentUserId;
  const future = parseISO(shift.startsAt) > now;
  const active = shift.status === 'scheduled' || shift.status === 'swapped';
  const absence = state.absences.find((a) => a.shiftId === shift.id);
  const swap = shift.swapRequestId ? swapById(state, shift.swapRequestId) : undefined;
  const swappedOn = swap?.respondedAt ? format(parseISO(swap.respondedAt), 'dd/MM') : undefined;

  const dbl = shift.assignedUserId === currentUserId ? doubleFor(shift.id, doubles) : undefined;

  const mates = state.shifts.filter(
    (s) => s.id !== shift.id && s.groupId === shift.groupId && s.startsAt === shift.startsAt && ['scheduled', 'swapped'].includes(s.status),
  );

  return (
    <div>
      <PageHeader title="Detalhe do plantão" back="/calendario" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <div className={cn('rounded-2xl border p-4', tone.soft)}>
          <div className="flex items-start gap-3">
            <Icon className="size-10 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold capitalize leading-tight">{formatDayLong(shift.startsAt)}</p>
              <p className="mt-0.5 text-sm">
                {periodLabel(shift.period)} · <span className="num">{formatRange(shift.startsAt, shift.endsAt)}</span>
              </p>
            </div>
            <ShiftStatusBadge status={shift.status} kind={shift.kind} />
          </div>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              <dt className="sr-only">Duração</dt>
              <dd className="num">{hours} horas</dd>
            </div>
            {dbl ? <div><dt className="sr-only">Dobra</dt><dd><DoubleBadge hours={dbl.hours} /></dd></div> : null}
            {group ? (
              <div className="flex items-center gap-1.5">
                <Users className="size-4" aria-hidden />
                <dt className="sr-only">Grupo</dt>
                <dd>{group.name}</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-3 flex items-center gap-2 border-t border-current/20 pt-3 text-sm">
            <UserAvatar user={assignee} size="sm" />
            <span>
              Escalado: <strong>{mine ? 'Você' : assignee?.name ?? '—'}</strong>
            </span>
          </div>
        </div>

        {dbl ? <DoubleLine shift={shift} doubles={doubles} /> : null}

        {(original || shift.kind === 'extra' || absence) ? (
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-2 font-display text-base font-semibold">Histórico</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {original ? (
                <li className={cn('flex items-center gap-2', TONES.swapped.text)}>
                  <Repeat className="size-4 shrink-0" aria-hidden />
                  Originalmente de {original.id === currentUserId ? 'você' : original.name}
                  {swappedOn ? <span className="num"> · trocado em {swappedOn}</span> : null}
                </li>
              ) : null}
              {shift.kind === 'extra' ? (
                <li className={cn('flex items-center gap-2', TONES.extra.text)}>
                  <Plus className="size-4 shrink-0" aria-hidden />
                  Plantão extra aceito por convite do gerente
                </li>
              ) : null}
              {absence ? (
                <li className={cn('flex flex-col gap-1', absence.type === 'absence' ? TONES.absent.text : TONES.medical.text)}>
                  <span className="flex items-center gap-2 font-medium">
                    {absence.type === 'absence' ? <Ban className="size-4 shrink-0" aria-hidden /> : <Stethoscope className="size-4 shrink-0" aria-hidden />}
                    {absence.type === 'absence' ? 'Falta' : 'Atestado'} registrado em <span className="num">{format(parseISO(absence.createdAt), 'dd/MM')}</span>
                  </span>
                  {absence.note ? <span className="pl-6 text-muted-foreground">“{absence.note}”</span> : null}
                  {absence.attachmentName ? (
                    <span className="flex items-center gap-1.5 pl-6 text-muted-foreground">
                      <Paperclip className="size-3.5" aria-hidden /> {absence.attachmentName}
                    </span>
                  ) : null}
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}

        <section className="rounded-xl border bg-card p-4">
          <h2 className="mb-2 font-display text-base font-semibold">Colegas do turno</h2>
          {mates.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {mates.map((s) => {
                const u = userById(state, s.assignedUserId);
                const role = roleIn(state, s.groupId, s.assignedUserId);
                return (
                  <li key={s.id} className="flex items-center gap-3">
                    <UserAvatar user={u} />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-sm font-medium">{s.assignedUserId === currentUserId ? 'Você' : firstName(u?.name ?? '?') + (u ? ' ' + u.name.split(' ').slice(1).join(' ') : '')}</p>
                      <p className="text-xs text-muted-foreground">{role === 'manager' ? 'Gerente' : 'Membro'}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Ninguém mais escalado neste turno.</p>
          )}
        </section>

        {mine && active ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            {future ? (
              <Link href={`/trocas/nova?shift=${shift.id}`} className={cn(buttonVariants(), 'h-11 flex-1')}>
                <Repeat aria-hidden /> Pedir troca
              </Link>
            ) : null}
            <Button variant="outline" className="h-11 flex-1" onClick={() => setAbsenceOpen(true)}>
              <Stethoscope aria-hidden /> Marcar falta / atestado
            </Button>
          </div>
        ) : null}
        {!mine ? <p className="text-center text-xs text-muted-foreground">Você está vendo o plantão de outra pessoa (somente leitura).</p> : null}
      </div>
      {mine && active ? <AbsenceDialog shiftId={shift.id} open={absenceOpen} onOpenChange={setAbsenceOpen} /> : null}
    </div>
  );
}
