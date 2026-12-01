'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { COLS, metricText, type ReportRow, type ReportTotals, type SortKey, type SortState } from './report-utils';

export interface ReportTableProps extends Omit<ComponentProps<'div'>, 'children'> {
  rows: ReportRow[];
  totals: ReportTotals;
  sort: SortState;
  onSort: (key: SortKey) => void;
}

/** Tabela ordenável do relatório (desktop). */
export function ReportTable({ rows, totals, sort, onSort, className, ...props }: ReportTableProps) {
  const sortIcon = (k: SortKey) =>
    sort.key !== k ? null : sort.dir === 'asc' ? (
      <ArrowUp className="size-3" aria-hidden />
    ) : (
      <ArrowDown className="size-3" aria-hidden />
    );
  const ariaSort = (k: SortKey) => (sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');

  return (
    <div data-slot="report-table" {...props} className={cn('rounded-xl border bg-card', className)}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead aria-sort={ariaSort('name')}>
              <button
                type="button"
                className="flex min-h-9 items-center gap-1 font-medium"
                onClick={() => onSort('name')}
              >
                Membro {sortIcon('name')}
              </button>
            </TableHead>
            {COLS.map((c) => (
              <TableHead key={c.key} aria-sort={ariaSort(c.key)} className="text-right">
                <button
                  type="button"
                  title={c.label}
                  className="ml-auto flex min-h-9 items-center gap-1 font-medium"
                  onClick={() => onSort(c.key)}
                >
                  {c.short} {sortIcon(c.key)}
                </button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">{r.name}</TableCell>
              {COLS.map((c) => (
                <TableCell key={c.key} className={cn('text-right num', r[c.key] === 0 && 'text-muted-foreground')}>
                  {metricText(c.key, r[c.key])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell className="font-semibold">Total</TableCell>
            {COLS.map((c) => (
              <TableCell key={c.key} className="text-right font-semibold num">
                {metricText(c.key, totals[c.key])}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
