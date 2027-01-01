'use client';

import { useMemo, useState } from 'react';
import { eachDayOfInterval, endOfMonth, startOfMonth } from 'date-fns';
import { AlertTriangle, CalendarCheck, Moon, Stethoscope, Sun, UserPlus } from 'lucide-react';
import { ManagerGate } from '@/components/common/ManagerGate';
import { PageHeader } from '@/components/common/PageHeader';
import { RangeNotice } from '@/components/common/RangeNotice';
import { StatTile } from '@/components/common/StatTile';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { groupById, staffingForDay } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { LEVEL_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { NeedyShiftsList } from './NeedyShiftsList';
import { StaffingDayPanel } from './StaffingDayPanel';
import { StaffingMiniBar } from '@/components/staffing/StaffingMiniBar';
import { needyShifts, staffingKpi } from './staffing-utils';

const LEVEL_LEGEND = { ok: 'Completo', warn: 'Falta 1', critical: 'Falta 2 ou mais' } as const;

function Legend() {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {(['ok', 'warn', 'critical'] as const).map((l) => (
        <span key={l} className="flex items-center gap-1">
          <span className={cn('size-2 rounded-full', TONES[LEVEL_TONE[l]].dot)} />
          {LEVEL_LEGEND[l]}
        </span>
      ))}
      <span className="flex items-center gap-1">
        <Sun className="size-3" /> diurno <Moon className="ml-1 size-3" /> noturno
      </span>
    </p>
  );
}

function Body({ groupId }: { groupId: string }) {
  const { state, now } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date | undefined>(undefined);
  const group = groupById(state, groupId)!;
  const status = useShiftRange(month, endOfMonth(month));

  const days = useMemo(() => eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }), [month]);
  const kpi = useMemo(() => staffingKpi(state, groupId, days, month), [state, groupId, days, month]);
  const needy = useMemo(() => needyShifts(state, group, now), [state, group, now]);

  return (
    <div>
      <PageHeader title="Lotação" subtitle={group.name} />
      <RangeNotice status={status} className="mb-3" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <StatTile label="Turnos ok" value={kpi.ok} tone="ok" icon={CalendarCheck} />
        <StatTile label="Em alerta" value={kpi.warn} tone="warn" icon={AlertTriangle} />
        <StatTile label="Críticos" value={kpi.critical} tone="critical" icon={AlertTriangle} />
        <StatTile label="Extras abertos" value={kpi.extrasOpen} tone="extra" icon={UserPlus} />
        <StatTile
          label="Faltas e atestados"
          value={kpi.absences}
          tone="absent"
          icon={Stethoscope}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      <div className="mt-4">
        <MonthGrid
          month={month}
          onMonthChange={(m) => {
            setMonth(m);
            setSelected(undefined);
          }}
          selected={selected}
          onSelectDay={setSelected}
          cellClassName="min-h-[3.75rem] md:min-h-24"
          renderDay={(date) => {
            const st = staffingForDay(state, groupId, date);
            return (
              <div className="mt-auto flex flex-col gap-1">
                <StaffingMiniBar period="day" staffing={st.day} />
                <StaffingMiniBar period="night" staffing={st.night} />
              </div>
            );
          }}
        />
        <Legend />
      </div>

      {selected ? <StaffingDayPanel className="mt-4" groupId={groupId} date={selected} /> : null}
      <NeedyShiftsList className="mt-6" items={needy} />
    </div>
  );
}

export function StaffingView() {
  return <ManagerGate title="Lotação">{(groupId) => <Body key={groupId} groupId={groupId} />}</ManagerGate>;
}
