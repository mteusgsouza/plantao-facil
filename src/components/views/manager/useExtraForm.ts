'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { addDays, format, isValid, parse } from 'date-fns';
import { toast } from 'sonner';
import { groupById, staffingForDay } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import type { Period, StaffingLevel } from '@/lib/types';
import { buildExtraCandidates, shiftRange } from './extra-utils';

const EMPTY = { free: [], dbl: [], busy: [] };

/** Estado do formulário de plantão extra, candidatos, seleção e envio dos convites. */
export function useExtraForm(groupId: string) {
  const params = useSearchParams();
  const { state, now, createExtra, currentUserId } = useMockStore();
  const group = groupById(state, groupId)!;

  const [date, setDate] = useState(() => {
    const q = params.get('date');
    return q && isValid(parse(q, 'yyyy-MM-dd', new Date())) ? q : format(addDays(now, 1), 'yyyy-MM-dd');
  });
  const [period, setPeriod] = useState<Period>(() => (params.get('period') === 'night' ? 'night' : 'day'));
  const [slots, setSlots] = useState(1);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  const range = useMemo(() => shiftRange(group, date, period), [group, date, period]);
  useShiftRange(range?.start ?? now, range?.end ?? now);
  const staffing = range ? staffingForDay(state, groupId, range.start)[period] : null;
  const candidates = useMemo(
    () => (range ? buildExtraCandidates({ state, groupId, range, period, currentUserId, now }) : EMPTY),
    [state, groupId, range, period, currentUserId, now],
  );
  const { free, dbl } = candidates;

  const pickedValid = picked.filter((id) => free.some((f) => f.user.id === id) || dbl.some((f) => f.user.id === id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const after = staffing ? staffing.count + slots : 0;
  const afterLevel: StaffingLevel = staffing
    ? after >= staffing.min
      ? 'ok'
      : after >= staffing.min - 1
        ? 'warn'
        : 'critical'
    : 'ok';

  const pickLeastLoaded = () => setPicked(free.slice(0, Math.max(slots, 1)).map((f) => f.user.id));

  const send = async () => {
    if (!range || pickedValid.length === 0) return;
    const r = await createExtra({
      groupId,
      date,
      startsAt: range.start.toISOString(),
      endsAt: range.end.toISOString(),
      period,
      slots,
      note: note.trim() || undefined,
      inviteUserIds: pickedValid,
    });
    if (r.error) return void toast.error(r.error);
    toast.success(
      `${pickedValid.length === 1 ? 'Convite enviado' : `${pickedValid.length} convites enviados`} para o extra ${period === 'day' ? 'diurno' : 'noturno'}`,
    );
    setPicked([]);
    setNote('');
  };

  return {
    group,
    form: { date, setDate, period, setPeriod, slots, setSlots, note, setNote },
    staffing,
    after,
    afterLevel,
    candidates,
    pickedValid,
    toggle,
    pickLeastLoaded,
    send,
  };
}
