import type { AbsenceType, MockState } from '../../types';
import { fmtName } from '../internal';
import { nowIso, notif } from './base';

export interface MarkAbsenceInput {
  shiftId: string;
  type: AbsenceType;
  note?: string;
  attachmentName?: string;
}
export function markAbsence(s: MockState, id: string, input: MarkAbsenceInput): MockState {
  const shift = s.shifts.find((x) => x.id === input.shiftId);
  if (!shift) return s;
  const absence = {
    id,
    shiftId: shift.id,
    userId: shift.assignedUserId,
    type: input.type,
    note: input.note,
    attachmentName: input.attachmentName,
    createdAt: nowIso(),
  };
  const managers = s.members.filter(
    (m) => m.groupId === shift.groupId && m.role === 'manager' && m.userId !== shift.assignedUserId,
  );
  const what = input.type === 'absence' ? 'marcou falta' : 'enviou atestado';
  return {
    ...s,
    absences: [...s.absences.filter((a) => a.shiftId !== shift.id), absence],
    shifts: s.shifts.map((x) =>
      x.id === shift.id ? { ...x, status: input.type === 'absence' ? 'absent' : 'medical_leave' } : x,
    ),
    notifications: [
      ...managers.map((m) =>
        notif({
          userId: m.userId,
          type: 'absence',
          title: input.type === 'absence' ? 'Falta registrada' : 'Atestado enviado',
          body: `${fmtName(s, shift.assignedUserId)} ${what} em ${new Date(shift.startsAt).toLocaleDateString('pt-BR')}.`,
          link: '/gerente',
        }),
      ),
      ...s.notifications,
    ],
  };
}

/** Remove o registro de falta/atestado: o plantão volta a agendado (ou trocado, se já não é de quem o tinha de início). */
export function clearAbsence(s: MockState, shiftId: string): MockState {
  const shift = s.shifts.find((x) => x.id === shiftId);
  if (!shift || (shift.status !== 'absent' && shift.status !== 'medical_leave')) return s;
  const status = shift.assignedUserId === shift.originalUserId ? 'scheduled' : 'swapped';
  return {
    ...s,
    absences: s.absences.filter((a) => a.shiftId !== shiftId),
    shifts: s.shifts.map((x) => (x.id === shiftId ? { ...x, status } : x)),
  };
}
