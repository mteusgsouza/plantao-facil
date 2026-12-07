import type { Absence, LeaveRequest, MockState, Shift } from '../types';
import { toLocalUserId } from './ids';
import { isRemoteShiftId } from './mergeTransfers';
import type { LeaveRequestRow, RemoteSnapshot, ShiftAbsenceRow } from './rows';

/** Falta/atestado do banco no formato do app (id = id do plantão: há um registro por plantão). Sem anexo (V-06). */
export function toAbsence(row: ShiftAbsenceRow, authUserId: string): Absence {
  return {
    id: row.shift_id,
    shiftId: row.shift_id,
    userId: toLocalUserId(row.user_id, authUserId),
    type: row.type === 'medical_leave' ? 'medical_certificate' : 'absence',
    ...(row.note ? { note: row.note } : {}),
    createdAt: row.created_at,
  };
}

/** Pedido de folga do banco no formato do app. */
export function toLeaveRequest(row: LeaveRequestRow, authUserId: string): LeaveRequest {
  return {
    id: row.id,
    userId: toLocalUserId(row.user_id, authUserId),
    groupId: row.group_id,
    shiftIds: row.shift_ids,
    reason: row.reason,
    ...(row.note ? { note: row.note } : {}),
    status: row.status,
    createdAt: row.created_at,
    ...(row.decided_at ? { decidedAt: row.decided_at } : {}),
    ...(row.decided_by ? { decidedBy: toLocalUserId(row.decided_by, authUserId) } : {}),
    ...(row.manager_note ? { managerNote: row.manager_note } : {}),
  };
}

/**
 * Faltas e pedidos de folga de grupo real vêm do banco. Os locais de grupo real (feitos antes da Fase 6, nunca vistos
 * pelo gerente) são descartados (T-08); os locais de outros grupos ficam.
 */
export function mergeAbsences(
  state: MockState,
  snap: RemoteSnapshot,
  authUserId: string,
  isRemoteGroup: (groupId: string) => boolean,
): Pick<MockState, 'absences' | 'leaves'> {
  return {
    absences: [
      ...state.absences.filter((a) => !isRemoteShiftId(a.shiftId)),
      ...(snap.absences ?? []).map((r) => toAbsence(r, authUserId)),
    ],
    leaves: [
      ...state.leaves.filter((l) => !isRemoteGroup(l.groupId)),
      ...(snap.leaves ?? []).map((r) => toLeaveRequest(r, authUserId)),
    ],
  };
}

/**
 * No banco o plantão ausente é só `absent` (V-06). Quem enxerga o registro (a própria pessoa e os gerentes) recebe
 * `shift_absences` e vê o tipo: atestado vira `medical_leave`. Os demais ficam com `absent` ("ausente").
 */
export function applyAbsenceTypes(shifts: Shift[], absences: Absence[]): Shift[] {
  const medical = new Set(absences.filter((a) => a.type === 'medical_certificate').map((a) => a.shiftId));
  return medical.size
    ? shifts.map((x) => (x.status === 'absent' && medical.has(x.id) ? { ...x, status: 'medical_leave' } : x))
    : shifts;
}
