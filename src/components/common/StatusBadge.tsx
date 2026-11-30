import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { ShiftKind, ShiftStatus, StaffingLevel, SwapStatus } from '@/lib/types';
import { KIND_LABEL, LEVEL_LABEL, LEVEL_TONE, STATUS_LABEL, STATUS_TONE, TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Badge genérico colorido por tom semântico. */
export function StatusBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <Badge variant="outline" className={cn('border', TONES[tone].soft, className)}>
      {children}
    </Badge>
  );
}

/** Badge do status do plantão (ou "Extra" se kind = extra). Retorna null para plantão regular agendado. */
export function ShiftStatusBadge({ status, kind, className }: { status: ShiftStatus; kind?: ShiftKind; className?: string }) {
  const tone = STATUS_TONE[status];
  if (tone) return <StatusBadge tone={tone} className={className}>{STATUS_LABEL[status]}</StatusBadge>;
  if (kind === 'extra') return <StatusBadge tone="extra" className={className}>{KIND_LABEL.extra}</StatusBadge>;
  return null;
}

export const SWAP_LABEL: Record<SwapStatus, string> = {
  pending: 'Pendente', accepted: 'Aceita', rejected: 'Recusada', cancelled: 'Cancelada', expired: 'Expirada',
};
const SWAP_TONE: Record<SwapStatus, Tone> = {
  pending: 'warn', accepted: 'swapped', rejected: 'absent', cancelled: 'personal', expired: 'personal',
};
export function SwapStatusBadge({ status, className }: { status: SwapStatus; className?: string }) {
  return <StatusBadge tone={SWAP_TONE[status]} className={className}>{SWAP_LABEL[status]}</StatusBadge>;
}

export function LevelBadge({ level, children, className }: { level: StaffingLevel; children?: ReactNode; className?: string }) {
  return <StatusBadge tone={LEVEL_TONE[level]} className={className}>{children ?? LEVEL_LABEL[level]}</StatusBadge>;
}
