import { format } from 'date-fns';
import type { MonthlyStats } from '@/lib/mock/selectors';

export type ReportRow = MonthlyStats & { id: string; name: string; swaps: number };
export type MetricKey = 'scheduled' | 'done' | 'hours' | 'swaps' | 'extras' | 'absences' | 'medicalCertificates';
export type SortKey = 'name' | MetricKey;
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}
export type ReportTotals = Record<MetricKey, number>;

export const COLS: { key: MetricKey; label: string; short: string }[] = [
  { key: 'scheduled', label: 'Previstos', short: 'Prev.' },
  { key: 'done', label: 'Realizados', short: 'Real.' },
  { key: 'hours', label: 'Horas', short: 'Horas' },
  { key: 'swaps', label: 'Trocas', short: 'Trocas' },
  { key: 'extras', label: 'Extras', short: 'Extras' },
  { key: 'absences', label: 'Faltas', short: 'Faltas' },
  { key: 'medicalCertificates', label: 'Atestados', short: 'Atest.' },
];

/** Valor de uma métrica formatado para exibição ("Nh" para horas). */
export const metricText = (key: MetricKey, value: number) => `${value}${key === 'hours' ? 'h' : ''}`;

export function sortRows(rows: ReportRow[], sort: SortState): ReportRow[] {
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = a[sort.key];
    const vb = b[sort.key];
    const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
    return c * sign || a.name.localeCompare(b.name);
  });
}

export function totalsOf(rows: ReportRow[]): ReportTotals {
  const totals = Object.fromEntries(COLS.map((c) => [c.key, 0])) as ReportTotals;
  for (const r of rows) for (const c of COLS) totals[c.key] += r[c.key];
  return totals;
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[;"\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const CSV_HEAD = [
  'Membro',
  'Previstos',
  'Realizados',
  'Horas previstas',
  'Horas realizadas',
  'Trocas cedidas',
  'Trocas recebidas',
  'Extras',
  'Faltas',
  'Atestados',
];

/** CSV com ponto e vírgula + BOM: abre corretamente no Excel em pt-BR. */
export function buildCsv(rows: ReportRow[]): string {
  const lines = rows.map((r) => [
    r.name,
    r.scheduled,
    r.done,
    r.hours,
    r.doneHours,
    r.swapsGiven,
    r.swapsReceived,
    r.extras,
    r.absences,
    r.medicalCertificates,
  ]);
  return '﻿' + [CSV_HEAD, ...lines].map((l) => l.map(csvCell).join(';')).join('\r\n');
}

/** "relatorio-grupo-a-2026-12.csv" */
export function csvFileName(groupName: string, month: Date): string {
  const slug = groupName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  return `relatorio-${slug}-${format(month, 'yyyy-MM')}.csv`;
}

/** Dispara o download de um CSV no navegador. */
export function downloadCsv(content: string, fileName: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
