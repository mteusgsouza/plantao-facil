import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface GroupNavProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  prevLabel: string;
  nextLabel: string;
}

/** ‹ período › + botão Hoje (navegação de dia/semana da escala do grupo). */
export function GroupNav({ label, onPrev, onNext, onToday, prevLabel, nextLabel, className, ...props }: GroupNavProps) {
  return (
    <div data-slot="group-nav" {...props} className={cn('flex items-center justify-between', className)}>
      <Button variant="ghost" size="icon" className="size-11" aria-label={prevLabel} onClick={onPrev}>
        <ChevronLeft />
      </Button>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium capitalize num">{label}</span>
        <Button variant="outline" size="sm" className="h-8" onClick={onToday}>
          Hoje
        </Button>
      </div>
      <Button variant="ghost" size="icon" className="size-11" aria-label={nextLabel} onClick={onNext}>
        <ChevronRight />
      </Button>
    </div>
  );
}
