import type { ExtraOfferStatus, LeaveReason, RequestStatus } from '../types';
import type { Tone } from './colors';

export const LEAVE_REASONS: LeaveReason[] = ['bank_hours', 'compensation', 'personal', 'other'];
export const LEAVE_REASON_LABEL: Record<LeaveReason, string> = {
  bank_hours: 'Banco de horas',
  compensation: 'Compensação',
  personal: 'Motivo pessoal',
  other: 'Outro',
};

type AnyRequestStatus = RequestStatus | ExtraOfferStatus;
export const REQUEST_STATUS_LABEL: Record<AnyRequestStatus, string> = {
  pending: 'Aguardando',
  approved: 'Aprovado',
  partially_approved: 'Aprovado em parte',
  rejected: 'Recusado',
  cancelled: 'Cancelado',
};
export const REQUEST_STATUS_TONE: Record<AnyRequestStatus, Tone> = {
  pending: 'warn',
  approved: 'ok',
  partially_approved: 'extra',
  rejected: 'absent',
  cancelled: 'personal',
};
