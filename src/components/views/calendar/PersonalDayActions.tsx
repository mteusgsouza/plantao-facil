'use client';

import { useState, type ComponentProps } from 'react';
import { useMockStore } from '@/lib/mock/store';
import type { Shift } from '@/lib/types';
import { AbsenceDialog } from './AbsenceDialog';
import { PersonalShiftActions } from './PersonalShiftActions';

export interface PersonalDayActionsProps extends ComponentProps<'div'> {
  shift: Shift;
}

/**
 * Ações rápidas de um plantão da escala pessoal no painel do dia (P-09): as mesmas do detalhe do plantão (troca,
 * folga, falta/atestado, tirar extra), sem precisar abri-lo.
 */
export function PersonalDayActions({ shift, ...props }: PersonalDayActionsProps) {
  const { state } = useMockStore();
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const absent = shift.status === 'absent' || shift.status === 'medical_leave';
  const absence = state.absences.find((a) => a.shiftId === shift.id);
  return (
    <>
      <PersonalShiftActions
        variant="compact"
        shift={shift}
        absent={absent}
        onMarkAbsence={() => setAbsenceOpen(true)}
        {...props}
      />
      <AbsenceDialog shiftId={shift.id} current={absence} open={absenceOpen} onOpenChange={setAbsenceOpen} />
    </>
  );
}
