import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface AddScheduleButtonProps extends Omit<ComponentProps<typeof Link>, 'href' | 'children'> {
  variant?: 'default' | 'outline';
}

/** "Adicionar escala": leva à escolha entre escala pessoal, entrar num grupo ou criar um grupo (G-06). */
export function AddScheduleButton({ variant = 'outline', className, ...props }: AddScheduleButtonProps) {
  return (
    <Link
      data-slot="add-schedule-button"
      href="/escala/adicionar"
      {...props}
      className={cn(buttonVariants({ variant }), 'h-11', className)}
    >
      <Plus aria-hidden /> Adicionar escala
    </Link>
  );
}
