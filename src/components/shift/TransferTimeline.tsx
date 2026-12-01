import { format, parseISO } from 'date-fns';
import { CalendarOff, CircleDot, CornerUpLeft, HandHelping, Plus, Repeat, Undo2, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { firstName } from '@/lib/format';
import { transferChain, type ChainStep } from '@/lib/schedule/transfers';
import type { Shift, User } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { TRANSFER_LABEL, TRANSFER_TONE } from '@/lib/ui/transferLabels';
import { cn } from '@/lib/utils';

type Part = 'root' | 'step' | 'avatar' | 'text' | 'date' | 'current';

export interface TransferTimelineProps extends Omit<ComponentProps<'ol'>, 'children'> {
  shift: Shift;
  users: User[];
  /** Mostra "você" no lugar do nome. */
  currentUserId?: string;
  classNames?: Partial<Record<Part, string>>;
}

const ICON: Record<ChainStep['type'], LucideIcon> = {
  origin: CircleDot,
  swap: Repeat,
  cover: HandHelping,
  undo: Undo2,
  return: CornerUpLeft,
  extra: Plus,
  leave: CalendarOff,
};
const MOVES = new Set<ChainStep['type']>(['origin', 'swap', 'cover', 'undo', 'return', 'extra']);

function stepText(step: ChainStep, who: ReactNode): ReactNode {
  switch (step.type) {
    case 'origin':
      return <>Plantão original · {who}</>;
    case 'return':
      return <>Devolvido para {who}</>;
    case 'undo':
      return <>Troca desfeita: volta para {who}</>;
    case 'extra':
      return <>Extra aceito por {who}</>;
    case 'leave':
      return <>Folga aprovada por {who}</>;
    default:
      return (
        <>
          {who} · {TRANSFER_LABEL[step.type]}
        </>
      );
  }
}

interface StepProps {
  step: ChainStep;
  user: User | undefined;
  you: boolean;
  current: boolean;
  last: boolean;
  classNames?: TransferTimelineProps['classNames'];
}

function CurrentTag({ name, className }: { name: string; className?: string }) {
  return (
    <span
      data-slot="transfer-current"
      className={cn('ml-1.5 rounded-full px-1.5 py-px text-[11px] font-medium', TONES.ok.soft, className)}
    >
      com {name} agora
    </span>
  );
}

function TimelineStep({ step, user, you, current, last, classNames }: StepProps) {
  const Icon = ICON[step.type];
  const name = user?.name ?? '?';
  return (
    <li
      data-slot="transfer-step"
      data-type={step.type}
      data-current={current ? '' : undefined}
      className={cn(
        'relative flex gap-2.5 pb-3 text-sm',
        last ? 'pb-0' : 'before:absolute before:top-7 before:bottom-0 before:left-3 before:w-px before:bg-border',
        classNames?.step,
      )}
    >
      <UserAvatar user={user} size="sm" highlight={you} className={cn('mt-0.5', classNames?.avatar)} />
      <div className={cn('min-w-0 flex-1', classNames?.text)}>
        <p className="flex items-center gap-1.5">
          <Icon className={cn('size-3.5 shrink-0', TONES[TRANSFER_TONE[step.type]].text)} aria-hidden />
          <span className="min-w-0">
            {stepText(step, <strong className="font-medium">{you ? 'você' : name}</strong>)}
          </span>
        </p>
        <p className={cn('text-xs text-muted-foreground num', classNames?.date)}>
          {step.at ? format(parseISO(step.at), 'dd/MM') : null}
          {current ? <CurrentTag name={you ? 'você' : firstName(name)} className={classNames?.current} /> : null}
        </p>
      </div>
    </li>
  );
}

/**
 * Linha do tempo da cadeia de um plantão: "Plantão original de A → B (troca, 02/12) → C (troca, 05/12) → devolvido
 * para A (08/12)". O passo em que o plantão está hoje leva `data-current`.
 */
export function TransferTimeline({
  shift,
  users,
  currentUserId,
  className,
  classNames,
  ...props
}: TransferTimelineProps) {
  const { steps } = transferChain(shift);
  const lastHolder = steps.findLastIndex((s) => MOVES.has(s.type));
  return (
    <ol data-slot="transfer-timeline" {...props} className={cn('flex flex-col', classNames?.root, className)}>
      {steps.map((step, i) => (
        <TimelineStep
          key={`${step.type}-${i}`}
          step={step}
          user={users.find((u) => u.id === step.userId)}
          you={step.userId === currentUserId}
          current={i === lastHolder}
          last={i === steps.length - 1}
          classNames={classNames}
        />
      ))}
    </ol>
  );
}
