'use client';

import { useState, type ReactNode } from 'react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { MOCK_NOW } from '@/lib/mock/seed';
import { cn } from '@/lib/utils';

export interface MonthGridProps {
  /** Mês exibido (controlado). Se omitido, o componente guarda o próprio estado. */
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Dia selecionado (destaque). */
  selected?: Date;
  onSelectDay?: (date: Date) => void;
  /** Conteúdo dentro da célula do dia (chips, pontos, contagens...). Mantenha compacto. */
  renderDay?: (date: Date) => ReactNode;
  /** "Hoje" (padrão: dia do mock, 01/12/2026). */
  today?: Date;
  className?: string;
  /** Altura mínima da célula. Padrão: min-h-[3.75rem] */
  cellClassName?: string;
  /**
   * Marca dias de plantão: devolve 'day' | 'night' | 'both' (ou undefined = sem marca).
   * A célula ganha contorno arredondado interno na cor do tom (--tone-day-icon / --tone-night-icon)
   * e fundo levemente tingido (--tone-*-soft). 'both' = contorno dividido âmbar (topo/esquerda) e
   * índigo (base/direita) + fundo em gradiente. Convive com "hoje" (número preenchido) e com o
   * dia selecionado (anel `primary` por fora do contorno).
   */
  getDayTone?: (date: Date) => 'day' | 'night' | 'both' | undefined;
}

const DAY = 'var(--tone-day-icon)';
const NIGHT = 'var(--tone-night-icon)';
const tint = (v: string) => `color-mix(in oklab, var(${v}-soft) 55%, transparent)`;

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

/** Grade mensal seg–dom, mobile-first. As setas trocam o mês. */
export function MonthGrid({
  month, defaultMonth, onMonthChange, selected, onSelectDay, renderDay, today = MOCK_NOW, className, cellClassName, getDayTone,
}: MonthGridProps) {
  const [inner, setInner] = useState(() => startOfMonth(defaultMonth ?? today));
  const current = startOfMonth(month ?? inner);
  const go = (delta: number) => {
    const next = addMonths(current, delta);
    if (month === undefined) setInner(next);
    onMonthChange?.(next);
  };
  const days = eachDayOfInterval({
    start: startOfWeek(current, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(current), { weekStartsOn: 1 }),
  });

  return (
    <div className={cn('w-full', className)}>
      <div className="mb-2 flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => go(-1)}>
          <ChevronLeft />
        </Button>
        <h2 className="font-display text-base font-semibold capitalize">{formatMonth(current)}</h2>
        <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => go(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 border-b pb-1 text-center text-[11px] font-medium uppercase text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border/60 [&>*]:bg-background">
        {days.map((date) => {
          const outside = !isSameMonth(date, current);
          const isToday = isSameDay(date, today);
          const isSel = !!selected && isSameDay(date, selected);
          const tone = getDayTone?.(date);
          const border = tone === 'day' ? DAY : tone === 'night' ? NIGHT : `${DAY} ${DAY} ${NIGHT} ${NIGHT}`;
          const tintStyle =
            tone === 'day'
              ? { backgroundColor: tint('--tone-day') }
              : tone === 'night'
                ? { backgroundColor: tint('--tone-night') }
                : tone === 'both'
                  ? { backgroundImage: `linear-gradient(135deg, ${tint('--tone-day')} 50%, ${tint('--tone-night')} 50%)` }
                  : undefined;
          return (
            <button
              key={date.toISOString()}
              type="button"
              onClick={() => onSelectDay?.(date)}
              aria-label={format(date, "d 'de' MMMM", { locale: ptBR })}
              aria-pressed={isSel}
              data-tone={tone}
              style={tintStyle}
              className={cn(
                'relative flex min-h-[3.75rem] flex-col items-stretch gap-0.5 p-1 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                outside && 'opacity-40',
                isToday && !isSel && 'z-[1] ring-1 ring-inset ring-foreground/30',
                isSel && 'z-10 bg-accent ring-2 ring-primary',
                cellClassName,
              )}
            >
              {tone ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0.5 rounded-lg border-2"
                  style={{ borderColor: border }}
                />
              ) : null}
              <span
                className={cn(
                  'flex size-5 items-center justify-center self-start rounded-full text-xs num',
                  isToday && 'bg-primary font-semibold text-primary-foreground',
                )}
              >
                {format(date, 'd')}
              </span>
              {renderDay ? <div className="flex min-w-0 flex-1 flex-col gap-0.5">{renderDay(date)}</div> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
