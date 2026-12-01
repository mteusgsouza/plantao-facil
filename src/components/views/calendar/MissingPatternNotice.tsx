import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface MissingPatternNoticeProps extends React.ComponentProps<'div'> {
  groupName: string;
  groupId: string;
}

export function MissingPatternNotice({ groupName, groupId, className, ...props }: MissingPatternNoticeProps) {
  return (
    <div
      data-slot="missing-pattern-notice"
      {...props}
      className={cn('flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm', className)}
    >
      <span>
        Você ainda não cadastrou sua escala em <strong>{groupName}</strong>.
      </span>
      <Link
        href={`/escala/nova?group=${groupId}`}
        className={cn(buttonVariants({ size: 'sm' }), 'h-11 shrink-0 px-3 sm:h-8')}
      >
        Cadastrar escala
      </Link>
    </div>
  );
}
