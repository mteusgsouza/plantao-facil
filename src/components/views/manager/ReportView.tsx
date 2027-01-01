'use client';

import { useMemo, useState } from 'react';
import { addMonths, endOfMonth, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { ManagerGate } from '@/components/common/ManagerGate';
import { PageHeader } from '@/components/common/PageHeader';
import { RangeNotice } from '@/components/common/RangeNotice';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { dutyMembersOfGroup, groupById, monthlyStats } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { downloadCsv } from '@/lib/download';
import { ReportCards } from './ReportCards';
import { ReportTable } from './ReportTable';
import {
  buildCsv,
  csvFileName,
  sortRows,
  totalsOf,
  type ReportRow,
  type SortKey,
  type SortState,
} from './report-utils';

function useReport(groupId: string) {
  const { state, now } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  const status = useShiftRange(month, endOfMonth(month));

  const rows = useMemo(() => {
    const list = dutyMembersOfGroup(state, groupId).map(({ user }): ReportRow => {
      const st = monthlyStats(state, { userId: user.id, groupId, month, now });
      return { ...st, id: user.id, name: user.name, swaps: st.swapsGiven + st.swapsReceived };
    });
    return sortRows(list, sort);
  }, [state, groupId, month, now, sort]);
  const totals = useMemo(() => totalsOf(rows), [rows]);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' },
    );
  return { month, setMonth, status, sort, setSort, toggleSort, rows, totals };
}

function Body({ groupId }: { groupId: string }) {
  const { state } = useMockStore();
  const group = groupById(state, groupId)!;
  const { month, setMonth, status, sort, setSort, toggleSort, rows, totals } = useReport(groupId);

  const exportCsv = () => {
    downloadCsv(buildCsv(rows), csvFileName(group.name, month));
    toast.success('Relatório exportado');
  };

  return (
    <div>
      <PageHeader
        title="Relatório"
        subtitle={group.name}
        action={
          <Button className="h-11" onClick={exportCsv} disabled={rows.length === 0 || status !== 'ready'}>
            <Download /> <span className="hidden sm:inline">Exportar</span> CSV
          </Button>
        }
      />
      <div className="mb-3 flex items-center justify-between rounded-xl border bg-card p-1">
        <Button
          variant="ghost"
          className="size-11"
          aria-label="Mês anterior"
          onClick={() => setMonth((m) => addMonths(m, -1))}
        >
          <ChevronLeft />
        </Button>
        <h2 className="font-display text-base font-semibold capitalize">{formatMonth(month)}</h2>
        <Button
          variant="ghost"
          className="size-11"
          aria-label="Próximo mês"
          onClick={() => setMonth((m) => addMonths(m, 1))}
        >
          <ChevronRight />
        </Button>
      </div>

      <RangeNotice status={status} className="mb-3" />
      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="Sem membros" description="Este grupo ainda não tem membros." />
      ) : (
        <>
          <ReportTable className="hidden md:block" rows={rows} totals={totals} sort={sort} onSort={toggleSort} />
          <ReportCards className="md:hidden" rows={rows} totals={totals} sort={sort} onSort={setSort} />
        </>
      )}
    </div>
  );
}

export function ReportView() {
  return (
    <ManagerGate title="Relatório" back="/gerente">
      {(groupId) => <Body key={groupId} groupId={groupId} />}
    </ManagerGate>
  );
}
