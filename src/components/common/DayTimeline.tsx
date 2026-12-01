import { format } from 'date-fns';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const H = 3_600_000;

export type TimelineTone = 'muted' | 'day' | 'night';

export interface TimelineBand {
  id?: string;
  start: Date | number;
  end: Date | number;
  tone: TimelineTone;
  /** Texto do tooltip nativo. */
  label?: string;
  /** `full`: altura toda; `inset`: faixa na metade de baixo (sobre as `full`). */
  lane?: 'full' | 'inset';
}

export interface TimelineMarker {
  id?: string;
  at: Date | number;
  /** Conteúdo do balão no topo da linha. */
  label: ReactNode;
}

export interface DayTimelineProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Início da janela. */
  start: Date;
  /** Duração da janela em horas (padrão 24). */
  hours?: number;
  bands?: TimelineBand[];
  markers?: TimelineMarker[];
  /** Intervalo entre marcas do eixo, em horas (padrão 6). */
  tickEvery?: number;
  formatTick?: (d: Date) => string;
  /** Rótulo acessível da linha do tempo (`role="img"`). */
  ariaLabel: string;
  /** Legenda abaixo do eixo. */
  legend?: ReactNode;
  classNames?: Partial<Record<'root' | 'track' | 'band' | 'marker' | 'axis' | 'legend', string>>;
}

const BAND_TONE: Record<TimelineTone, string> = {
  muted: 'bg-foreground/25',
  day: 'tone-day border',
  night: 'tone-night border',
};

const LANE: Record<NonNullable<TimelineBand['lane']>, string> = {
  full: 'inset-y-0',
  inset: 'top-6 bottom-1 rounded-md opacity-90',
};

/** Faixa [s, e] recortada à janela, em % da largura; `null` se fora da janela. */
function bandStyle(winStart: number, winMs: number, s: number, e: number): CSSProperties | null {
  const a = Math.max(s, winStart);
  const b = Math.min(e, winStart + winMs);
  const pct = (ms: number) => ((ms - winStart) / winMs) * 100;
  return b > a ? { left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` } : null;
}

/** Linha do tempo genérica: faixas coloridas (`bands`) e marcadores verticais (`markers`) sobre uma janela de horas. */
export function DayTimeline({
  start,
  hours = 24,
  bands = [],
  markers = [],
  tickEvery = 6,
  formatTick = (d) => format(d, 'HH:mm'),
  ariaLabel,
  legend,
  className,
  classNames,
  ...props
}: DayTimelineProps) {
  const winStart = start.getTime();
  const winMs = hours * H;
  const pct = (at: Date | number) => ((new Date(at).getTime() - winStart) / winMs) * 100;
  const ticks = Array.from({ length: Math.floor(hours / tickEvery) + 1 }, (_, i) => i * tickEvery);

  return (
    <div
      data-slot="day-timeline"
      role="img"
      aria-label={ariaLabel}
      {...props}
      className={cn('mt-3', classNames?.root, className)}
    >
      <div
        data-slot="day-timeline-track"
        className={cn('relative h-14 overflow-hidden rounded-lg border bg-muted/40', classNames?.track)}
      >
        {bands.map((b, i) => {
          const style = bandStyle(winStart, winMs, new Date(b.start).getTime(), new Date(b.end).getTime());
          return style ? (
            <div
              key={b.id ?? i}
              data-slot="day-timeline-band"
              data-tone={b.tone}
              title={b.label}
              className={cn('absolute', LANE[b.lane ?? 'full'], BAND_TONE[b.tone], classNames?.band)}
              style={style}
            />
          ) : null;
        })}
        {markers.map((m, i) => (
          <div key={m.id ?? i} data-slot="day-timeline-marker" className={classNames?.marker}>
            <div className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${pct(m.at)}%` }} />
            <div
              className="absolute top-0.5 -translate-x-1/2 rounded bg-primary px-1 text-[10px] font-semibold text-primary-foreground num"
              style={{ left: `clamp(1.5rem, ${pct(m.at)}%, calc(100% - 1.5rem))` }}
            >
              {m.label}
            </div>
          </div>
        ))}
      </div>
      <div
        data-slot="day-timeline-axis"
        className={cn('mt-1 flex justify-between text-[10px] text-muted-foreground num', classNames?.axis)}
      >
        {ticks.map((k) => (
          <span key={k}>{formatTick(new Date(winStart + k * H))}</span>
        ))}
      </div>
      {legend ? (
        <div data-slot="day-timeline-legend" className={cn('mt-2 text-xs text-muted-foreground', classNames?.legend)}>
          {legend}
        </div>
      ) : null}
    </div>
  );
}
