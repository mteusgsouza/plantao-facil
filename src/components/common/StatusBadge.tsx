import type { ComponentProps, ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { ExtraOfferStatus, RequestStatus, ShiftKind, ShiftStatus, StaffingLevel, SwapStatus } from '@/lib/types';
import { KIND_LABEL, LEVEL_LABEL, LEVEL_TONE, STATUS_LABEL, STATUS_TONE, TONES, type Tone } from '@/lib/ui/colors';
import { REQUEST_STATUS_LABEL, REQUEST_STATUS_TONE } from '@/lib/ui/requestLabels';
import { cn } from '@/lib/utils';

type BadgeProps = Omit<ComponentProps<typeof Badge>, 'variant'>;

/** Badge genérico colorido por tom semântico. */
export function StatusBadge({ tone, children, className, ...props }: BadgeProps & { tone: Tone }) {
  return (
    <Badge
      data-slot="status-badge"
      data-tone={tone}
      variant="outline"
      {...props}
      className={cn('border', TONES[tone].soft, className)}
    >
      {children}
    </Badge>
  );
}

/** Badge do status do plantão (ou "Extra" se kind = extra). Retorna null para plantão regular agendado. */
export function ShiftStatusBadge({
  status,
  kind,
  masked,
  ...props
}: Omit<BadgeProps, 'children'> & {
  status: ShiftStatus;
  kind?: ShiftKind;
  /** Falta/atestado visto por quem não pode saber o tipo (colega comum, V-06): mostra só "Ausente". */
  masked?: boolean;
}) {
  const tone = masked ? STATUS_TONE.absent : STATUS_TONE[status];
  if (tone)
    return (
      <StatusBadge tone={tone} data-status={masked ? 'absent' : status} {...props}>
        {masked ? 'Ausente' : STATUS_LABEL[status]}
      </StatusBadge>
    );
  if (kind === 'extra')
    return (
      <StatusBadge tone="extra" {...props}>
        {KIND_LABEL.extra}
      </StatusBadge>
    );
  return null;
}

export const SWAP_LABEL: Record<SwapStatus, string> = {
  pending: 'Pendente',
  accepted: 'Aceita',
  rejected: 'Recusada',
  cancelled: 'Cancelada',
  expired: 'Expirada',
};
const SWAP_TONE: Record<SwapStatus, Tone> = {
  pending: 'warn',
  accepted: 'swapped',
  rejected: 'absent',
  cancelled: 'personal',
  expired: 'personal',
};
export function SwapStatusBadge({ status, ...props }: Omit<BadgeProps, 'children'> & { status: SwapStatus }) {
  return (
    <StatusBadge tone={SWAP_TONE[status]} data-status={status} {...props}>
      {SWAP_LABEL[status]}
    </StatusBadge>
  );
}

export function LevelBadge({
  level,
  children,
  ...props
}: Omit<BadgeProps, 'children'> & { level: StaffingLevel; children?: ReactNode }) {
  return (
    <StatusBadge tone={LEVEL_TONE[level]} data-level={level} {...props}>
      {children ?? LEVEL_LABEL[level]}
    </StatusBadge>
  );
}

/** Badge do status de um pedido de folga ou de oferta de extra. */
export function RequestStatusBadge({
  status,
  ...props
}: Omit<BadgeProps, 'children'> & { status: RequestStatus | ExtraOfferStatus }) {
  return (
    <StatusBadge tone={REQUEST_STATUS_TONE[status]} data-status={status} {...props}>
      {REQUEST_STATUS_LABEL[status]}
    </StatusBadge>
  );
}
