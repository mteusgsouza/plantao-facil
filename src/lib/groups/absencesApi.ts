import { supabaseBrowser } from '../supabase/client';
import { callRpc } from './rpc';

/** Faltas/atestados de plantões que terminam desde `from` (ISO); o RLS entrega só os da pessoa e, ao gerente, os do grupo. */
export const selectShiftAbsences = (from: string) =>
  supabaseBrowser()
    .from('shift_absences')
    .select('shift_id, group_id, user_id, type, note, created_by, created_at, shift_overrides!inner(ends_at)')
    .gte('shift_overrides.ends_at', from);

/** Pedidos de folga pendentes e os criados desde `from` (ISO); o RLS entrega só os da pessoa e, ao gerente, os do grupo. */
export const selectLeaveRequests = (from: string) =>
  supabaseBrowser().from('leave_requests').select('*').or(`status.eq.pending,created_at.gte.${from}`);

export const setShiftAbsenceRemote = (shiftId: string, type: 'absence' | 'medical_leave', note: string | null) =>
  callRpc<null>('set_shift_absence', { p_shift: shiftId, p_type: type, p_note: note });

export const clearShiftAbsenceRemote = (shiftId: string) => callRpc<null>('clear_shift_absence', { p_shift: shiftId });

export const requestLeaveRemote = (shiftIds: string[], reason: string, note: string | null) =>
  callRpc<string>('request_leave', { p_shifts: shiftIds, p_reason: reason, p_note: note });

export const cancelLeaveRemote = (id: string) => callRpc<null>('cancel_leave', { p_id: id });

export const decideLeaveRemote = (id: string, approve: boolean, note?: string) =>
  callRpc<null>('decide_leave', { p_id: id, p_approve: approve, p_note: note ?? null });
