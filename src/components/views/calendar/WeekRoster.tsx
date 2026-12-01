'use client';

import Link from 'next/link';
import { format, isSameDay } from 'date-fns';
import { ChevronRight, Moon, Plus, Repeat, Sun, UserPlus } from 'lucide-react';
import { AvatarStack } from '@/components/common/AvatarStack';
import { LevelBadge, ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { buttonVariants } from '@/components/ui/button';
import { firstName, formatDayShort } from '@/lib/format';
import { groupById, roleIn } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Period } from '@/lib/types';
import { LEVEL_LABEL, PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { rosterForDay, stackUser, type RosterSlot } from './groupData';

const PERIODS = ['day', 'night'] as const;
const PERIOD_RANGE: Record<Period, string> = { day: 'Diurno · 07h–19h', night: 'Noturno · 19h–07h' };

export function PeriodIcon({ period, className }: { period: Period; className?: string }) {
  const Icon = period === 'day' ? Sun : Moon;
  return (
    <span className={cn('flex shrink-0 items-center justify-center rounded-lg border', TONES[PERIOD_TONE[period]].soft, className)}>
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{period === 'day' ? 'Diurno' : 'Noturno'}</span>
    </span>
  );
}

/** "3/3" com bolinha na cor da lotação (gerente: badge com nível). */
export function Count({ slot, manager, className }: { slot: RosterSlot['staffing']; manager: boolean; className?: string }) {
  if (manager) {
    return (
      <LevelBadge level={slot.level} className={cn('num', className)}>
        {slot.count}/{slot.min} · {LEVEL_LABEL[slot.level]}
      </LevelBadge>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px] text-muted-foreground num', className)} title={`Lotação: ${LEVEL_LABEL[slot.level]}`}>
      <span className={cn('size-1.5 rounded-full', TONES[slot.level].dot)} aria-hidden />
      {slot.count}/{slot.min}
    </span>
  );
}

function ExtraLink({ date, period, compact }: { date: Date; period: Period; compact?: boolean }) {
  return (
    <Link
      href={`/gerente/extra?date=${format(date, 'yyyy-MM-dd')}&period=${period}`}
      aria-label="Convocar extra"
      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), compact ? 'h-7 gap-1 px-1.5 text-[11px]' : 'h-9')}
    >
      <UserPlus aria-hidden className={compact ? 'size-3' : undefined} /> {compact ? 'Extra' : 'Convocar extra'}
    </Link>
  );
}

/** Semana em md+: 7 colunas (dias) × 2 linhas (Diurno / Noturno), com fotos. */
export function WeekGrid({ groupId, days, manager, onOpenDay }: { groupId: string; days: Date[]; manager: boolean; onOpenDay: (d: Date) => void }) {
  const { state, now, currentUserId } = useMockStore();
  const rosters = days.map((d) => rosterForDay(state, groupId, d, currentUserId));
  return (
    <div className="hidden gap-1.5 md:grid md:grid-cols-[2.25rem_repeat(7,minmax(0,1fr))]">
      <div />
      {days.map((d) => {
        const today = isSameDay(d, now);
        return (
          <button
            key={d.toISOString()}
            type="button"
            onClick={() => onOpenDay(d)}
            className={cn(
              'rounded-lg px-1 py-1.5 text-center text-xs font-medium capitalize outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
              today && 'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
            aria-label={`Abrir ${formatDayShort(d)}`}
          >
            {formatDayShort(d)}
          </button>
        );
      })}
      {PERIODS.map((period) => (
        <div key={period} className="contents">
          <PeriodIcon period={period} className="h-full min-h-24 w-9" />
          {days.map((d, i) => {
            const slot = rosters[i][period];
            const present = slot.people.filter((p) => !p.absent);
            const absent = slot.people.filter((p) => p.absent);
            const replaced = slot.people.filter((p) => p.replaced);
            return (
              <div key={d.toISOString()} className={cn('flex min-h-24 min-w-0 flex-col gap-1.5 rounded-lg border p-1.5', TONES[PERIOD_TONE[period]].soft)}>
                <div className="flex items-center justify-between gap-1">
                  <Count slot={slot.staffing} manager={manager} className="min-w-0 truncate" />
                  {replaced.length ? (
                    <span
                      className={cn('flex items-center', TONES.swapped.text)}
                      title={replaced.map((p) => `${firstName(p.user?.name ?? '?')} no lugar de ${p.replaced}`).join('; ')}
                    >
                      <Repeat className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </div>
                {slot.people.length ? (
                  <>
                    <AvatarStack
                      users={slot.people.map(stackUser)}
                      max={4}
                      size="sm"
                      highlightIds={[currentUserId]}
                      mutedIds={absent.map((p) => p.user?.id ?? '')}
                    />
                    <p className="truncate text-[11px] leading-tight text-foreground/80" title={slot.people.map((p) => p.title).join('\n')}>
                      {present.map((p) => firstName(p.user?.name ?? '?')).join(', ') || '—'}
                    </p>
                    {absent.length ? (
                      <p className="truncate text-[11px] leading-tight text-muted-foreground line-through">
                        {absent.map((p) => firstName(p.user?.name ?? '?')).join(', ')}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Ninguém</p>
                )}
                {manager && slot.staffing.level !== 'ok' ? <ExtraLink date={d} period={period} compact /> : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Uma pessoa na fileira rolável (mobile). */
function PersonChip({ person }: { person: RosterSlot['people'][number] }) {
  return (
    <Link
      href={`/plantao/${person.shift.id}`}
      title={person.title}
      className="flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <UserAvatar user={person.user} size="md" muted={person.absent} highlight={person.mine} />
      <span className={cn('w-full truncate text-center text-[11px] leading-tight', person.mine && 'font-semibold', person.absent && 'text-muted-foreground line-through')}>
        {firstName(person.user?.name ?? '?')}
      </span>
      {person.replaced ? (
        <span className={cn('flex w-full items-center justify-center gap-0.5 text-[10px] leading-none', TONES.swapped.text)}>
          <Repeat className="size-2.5 shrink-0" aria-hidden />
          <span className="truncate">{person.replaced}</span>
        </span>
      ) : person.shift.kind === 'extra' ? (
        <span className={cn('flex items-center text-[10px] leading-none', TONES.extra.text)}>
          <Plus className="size-2.5" aria-hidden />
          extra
        </span>
      ) : null}
    </Link>
  );
}

/** Semana em mobile: lista de dias, cada um com as duas linhas e fileira rolável de fotos. */
export function WeekList({ groupId, days, manager, onOpenDay }: { groupId: string; days: Date[]; manager: boolean; onOpenDay: (d: Date) => void }) {
  const { state, now, currentUserId } = useMockStore();
  return (
    <div className="flex flex-col gap-3 md:hidden">
      {days.map((d) => {
        const r = rosterForDay(state, groupId, d, currentUserId);
        const today = isSameDay(d, now);
        return (
          <section key={d.toISOString()} className={cn('rounded-xl border bg-card px-3 py-2', today && 'ring-1 ring-primary')} aria-label={formatDayShort(d)}>
            <button type="button" onClick={() => onOpenDay(d)} className="flex min-h-9 w-full items-center justify-between text-left outline-none focus-visible:underline">
              <h3 className={cn('text-sm font-semibold capitalize', today && 'text-primary')}>
                {today ? 'Hoje · ' : ''}
                {formatDayShort(d)}
              </h3>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
            <div className="divide-y">
              {PERIODS.map((period) => (
                <div key={period} className="flex gap-2.5 py-2">
                  <PeriodIcon period={period} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex flex-wrap items-center gap-2">
                      <Count slot={r[period].staffing} manager={manager} />
                      {manager && r[period].staffing.level !== 'ok' ? <ExtraLink date={d} period={period} compact /> : null}
                    </div>
                    {r[period].people.length ? (
                      <div className="-mx-1 flex gap-0.5 overflow-x-auto px-1 pb-1">
                        {r[period].people.map((p) => (
                          <PersonChip key={p.shift.id} person={p} />
                        ))}
                      </div>
                    ) : (
                      <p className="py-1 text-xs text-muted-foreground">Ninguém escalado</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Dia detalhado: dois turnos com foto grande, nome, papel, status, grupo e atalho para o plantão. */
export function DayRoster({ groupId, date, manager }: { groupId: string; date: Date; manager: boolean }) {
  const { state, now, currentUserId } = useMockStore();
  const r = rosterForDay(state, groupId, date, currentUserId);
  const group = groupById(state, groupId);
  const isToday = isSameDay(date, now);
  return (
    <section className={cn('rounded-xl border bg-card px-3 py-2', isToday && 'ring-1 ring-primary')} aria-label={formatDayShort(date)}>
      <h3 className={cn('pt-1 text-sm font-semibold capitalize', isToday && 'text-primary')}>
        {isToday ? 'Hoje · ' : ''}
        {formatDayShort(date)}
      </h3>
      <div className="divide-y">
        {PERIODS.map((period) => {
          const slot = r[period];
          return (
            <div key={period} className="py-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <PeriodIcon period={period} className="size-8" />
                <span className="text-xs font-medium text-muted-foreground">{PERIOD_RANGE[period]}</span>
                <Count slot={slot.staffing} manager={manager} />
                {manager && slot.staffing.level !== 'ok' ? <ExtraLink date={date} period={period} /> : null}
              </div>
              {slot.people.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {slot.people.map((p) => (
                    <li key={p.shift.id}>
                      <Link
                        href={`/plantao/${p.shift.id}`}
                        className="flex min-h-14 items-center gap-3 rounded-xl border p-2 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <UserAvatar user={p.user} size="lg" muted={p.absent} highlight={p.mine} />
                        <div className="min-w-0 flex-1 leading-tight">
                          <p className={cn('truncate text-sm font-medium', p.absent && 'text-muted-foreground line-through')}>
                            {p.user?.name ?? '?'}
                            {p.mine ? ' (você)' : ''}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {roleIn(state, groupId, p.shift.assignedUserId) === 'manager' ? 'Gerente' : 'Membro'}
                            {group ? ` · ${group.name}` : ''}
                          </p>
                          {p.replaced ? (
                            <p className={cn('text-[11px]', TONES.swapped.text)}>
                              <Repeat className="mr-0.5 inline size-3" aria-hidden />
                              no lugar de {p.replaced}
                            </p>
                          ) : null}
                        </div>
                        <ShiftStatusBadge status={p.shift.status} kind={p.shift.kind} />
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Ninguém escalado</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
