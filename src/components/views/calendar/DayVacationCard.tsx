'use client';

import { Palmtree, Pencil } from 'lucide-react';
import { useState } from 'react';
import { VacationDialog } from '@/components/personal/VacationDialog';
import { Button } from '@/components/ui/button';
import { vacationLabel } from '@/lib/personal/vacation';
import type { PersonalVacation } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface DayVacationCardProps extends React.ComponentProps<'div'> {
  vacation: PersonalVacation;
}

/** Painel do dia em férias (C-11): o período, o aviso de que não dá para marcar plantão e "Alterar férias". */
export function DayVacationCard({ vacation, className, ...props }: DayVacationCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <div
      data-slot="day-panel-vacation"
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border p-3 text-sm font-medium', TONES.vacation.soft, className)}
    >
      <div className="flex items-center gap-3">
        <Palmtree className="size-4 shrink-0" aria-hidden />
        <span className="flex flex-col">
          {vacationLabel(vacation)}
          <span className="text-xs font-normal opacity-80">Dia de férias: não dá para marcar plantão.</span>
        </span>
      </div>
      <Button variant="outline" className="h-11 w-full" onClick={() => setOpen(true)}>
        <Pencil aria-hidden /> Alterar férias
      </Button>
      <VacationDialog open={open} onOpenChange={setOpen} vacation={vacation} />
    </div>
  );
}
