'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ComponentProps } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { COLS, metricText, type ReportRow, type ReportTotals, type SortKey, type SortState } from './report-utils';

export interface ReportCardsProps extends Omit<ComponentProps<'div'>, 'children'> {
  rows: ReportRow[];
  totals: ReportTotals;
  sort: SortState;
  onSort: (sort: SortState) => void;
}

/** Relatório em cartões com seletor de ordenação (mobile). */
export function ReportCards({ rows, totals, sort, onSort, className, ...props }: ReportCardsProps) {
  return (
    <div data-slot="report-cards" {...props} className={cn(className)}>
      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
        <label htmlFor="report-sort">Ordenar por</label>
        <select
          id="report-sort"
          value={sort.key}
          onChange={(e) => onSort({ key: e.target.value as SortKey, dir: e.target.value === 'name' ? 'asc' : 'desc' })}
          className="h-11 rounded-lg border bg-background px-2 text-sm text-foreground"
        >
          <option value="name">Nome</option>
          {COLS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          className="size-11"
          aria-label={sort.dir === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
          onClick={() => onSort({ ...sort, dir: sort.dir === 'asc' ? 'desc' : 'asc' })}
        >
          {sort.dir === 'asc' ? <ArrowUp /> : <ArrowDown />}
        </Button>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-xl border bg-card p-3">
            <div className="mb-2 flex items-center gap-2">
              <UserAvatar user={{ name: r.name }} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
              <span className="text-sm text-muted-foreground num">{r.hours}h</span>
            </div>
            <dl className="grid grid-cols-3 gap-x-2 gap-y-1.5 text-xs">
              {COLS.filter((c) => c.key !== 'hours').map((c) => (
                <div key={c.key}>
                  <dt className="text-muted-foreground">{c.label}</dt>
                  <dd className="text-sm font-semibold num">{r[c.key]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-xl border bg-muted/50 p-3">
        <p className="mb-1 text-sm font-semibold">Total</p>
        <dl className="grid grid-cols-3 gap-x-2 gap-y-1.5 text-xs">
          {COLS.map((c) => (
            <div key={c.key}>
              <dt className="text-muted-foreground">{c.label}</dt>
              <dd className="text-sm font-semibold num">{metricText(c.key, totals[c.key])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
