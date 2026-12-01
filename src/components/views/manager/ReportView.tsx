'use client';

import { useMemo, useState } from 'react';
import { addMonths, format, startOfMonth } from 'date-fns';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatMonth } from '@/lib/format';
import { groupById, membersOfGroup, monthlyStats, type MonthlyStats } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { ManagerGate } from './ManagerGate';

type Row = MonthlyStats & { id: string; name: string; swaps: number };
type SortKey = 'name' | 'scheduled' | 'done' | 'hours' | 'swaps' | 'extras' | 'absences' | 'medicalCertificates';

const COLS: { key: SortKey; label: string; short: string }[] = [
  { key: 'scheduled', label: 'Previstos', short: 'Prev.' },
  { key: 'done', label: 'Realizados', short: 'Real.' },
  { key: 'hours', label: 'Horas', short: 'Horas' },
  { key: 'swaps', label: 'Trocas', short: 'Trocas' },
  { key: 'extras', label: 'Extras', short: 'Extras' },
  { key: 'absences', label: 'Faltas', short: 'Faltas' },
  { key: 'medicalCertificates', label: 'Atestados', short: 'Atest.' },
];

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[;"\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function buildCsv(rows: Row[]): string {
  const head = ['Membro', 'Previstos', 'Realizados', 'Horas previstas', 'Horas realizadas', 'Trocas cedidas', 'Trocas recebidas', 'Extras', 'Faltas', 'Atestados'];
  const lines = rows.map((r) => [r.name, r.scheduled, r.done, r.hours, r.doneHours, r.swapsGiven, r.swapsReceived, r.extras, r.absences, r.medicalCertificates]);
  // ponto e vírgula + BOM: abre corretamente no Excel em pt-BR
  return '﻿' + [head, ...lines].map((l) => l.map(csvCell).join(';')).join('\r\n');
}

function Body({ groupId }: { groupId: string }) {
  const { state, now } = useMockStore();
  const group = groupById(state, groupId)!;
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' });

  const rows = useMemo<Row[]>(() => {
    const list = membersOfGroup(state, groupId).map(({ user }): Row => {
      const st = monthlyStats(state, user.id, groupId, month, now);
      return { ...st, id: user.id, name: user.name, swaps: st.swapsGiven + st.swapsReceived };
    });
    const sign = sort.dir === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return c * sign || a.name.localeCompare(b.name);
    });
  }, [state, groupId, month, now, sort]);

  const totals = useMemo(
    () => rows.reduce((t, r) => ({
      scheduled: t.scheduled + r.scheduled, done: t.done + r.done, hours: t.hours + r.hours, swaps: t.swaps + r.swaps,
      extras: t.extras + r.extras, absences: t.absences + r.absences, medicalCertificates: t.medicalCertificates + r.medicalCertificates,
    }), { scheduled: 0, done: 0, hours: 0, swaps: 0, extras: 0, absences: 0, medicalCertificates: 0 }),
    [rows],
  );

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }));

  function exportCsv() {
    const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-${group.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')}-${format(month, 'yyyy-MM')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success('Relatório exportado');
  }

  const sortIcon = (k: SortKey) =>
    sort.key === k ? (sort.dir === 'asc' ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />) : null;
  const ariaSort = (k: SortKey) => (sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');

  return (
    <div>
      <PageHeader
        title="Relatório"
        subtitle={group.name}
        action={<Button className="h-11" onClick={exportCsv} disabled={rows.length === 0}><Download /> <span className="hidden sm:inline">Exportar</span> CSV</Button>}
      />
      <div className="mb-3 flex items-center justify-between rounded-xl border bg-card p-1">
        <Button variant="ghost" className="size-11" aria-label="Mês anterior" onClick={() => setMonth((m) => addMonths(m, -1))}><ChevronLeft /></Button>
        <h2 className="font-display text-base font-semibold capitalize">{formatMonth(month)}</h2>
        <Button variant="ghost" className="size-11" aria-label="Próximo mês" onClick={() => setMonth((m) => addMonths(m, 1))}><ChevronRight /></Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="Sem membros" description="Este grupo ainda não tem membros." />
      ) : (
        <>
          {/* desktop: tabela */}
          <div className="hidden rounded-xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead aria-sort={ariaSort('name')}>
                    <button type="button" className="flex min-h-9 items-center gap-1 font-medium" onClick={() => toggleSort('name')}>Membro {sortIcon("name")}</button>
                  </TableHead>
                  {COLS.map((c) => (
                    <TableHead key={c.key} aria-sort={ariaSort(c.key)} className="text-right">
                      <button type="button" title={c.label} className="ml-auto flex min-h-9 items-center gap-1 font-medium" onClick={() => toggleSort(c.key)}>{c.short} {sortIcon(c.key)}</button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    {COLS.map((c) => (
                      <TableCell key={c.key} className={cn('num text-right', r[c.key as Exclude<SortKey, 'name'>] === 0 && 'text-muted-foreground')}>{r[c.key as Exclude<SortKey, 'name'>]}{c.key === 'hours' ? 'h' : ''}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total</TableCell>
                  {COLS.map((c) => (
                    <TableCell key={c.key} className="num text-right font-semibold">{totals[c.key as Exclude<SortKey, 'name'>]}{c.key === 'hours' ? 'h' : ''}</TableCell>
                  ))}
                </TableRow>
              </TableFooter>
            </Table>
          </div>

          {/* mobile: cards */}
          <div className="md:hidden">
            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <label htmlFor="report-sort">Ordenar por</label>
              <select
                id="report-sort" value={sort.key} onChange={(e) => setSort({ key: e.target.value as SortKey, dir: e.target.value === 'name' ? 'asc' : 'desc' })}
                className="h-11 rounded-lg border bg-background px-2 text-sm text-foreground"
              >
                <option value="name">Nome</option>
                {COLS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <Button variant="outline" className="size-11" aria-label={sort.dir === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                onClick={() => setSort((s) => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }))}>
                {sort.dir === 'asc' ? <ArrowUp /> : <ArrowDown />}
              </Button>
            </div>
            <ul className="space-y-2">
              {rows.map((r) => (
                <li key={r.id} className="rounded-xl border bg-card p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <UserAvatar user={{ name: r.name }} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
                    <span className="num text-sm text-muted-foreground">{r.hours}h</span>
                  </div>
                  <dl className="grid grid-cols-3 gap-x-2 gap-y-1.5 text-xs">
                    {COLS.filter((c) => c.key !== 'hours').map((c) => (
                      <div key={c.key}>
                        <dt className="text-muted-foreground">{c.label}</dt>
                        <dd className="num text-sm font-semibold">{r[c.key as Exclude<SortKey, 'name'>]}</dd>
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
                    <dd className="num text-sm font-semibold">{totals[c.key as Exclude<SortKey, 'name'>]}{c.key === 'hours' ? 'h' : ''}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function ReportView() {
  return <ManagerGate title="Relatório" back="/gerente">{(groupId) => <Body key={groupId} groupId={groupId} />}</ManagerGate>;
}
