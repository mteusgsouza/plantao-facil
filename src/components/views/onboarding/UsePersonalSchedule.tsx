'use client';

import { CalendarDays } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PersonalSource } from './usePersonalSources';

export interface UsePersonalScheduleProps extends Omit<ComponentProps<'div'>, 'onSelect'> {
  sources: PersonalSource[];
  onSelect: (groupId: string) => void;
}

/** Atalho no assistente de grupo: preenche com uma escala pessoal que a pessoa já tem (P-09). */
export function UsePersonalSchedule({ sources, onSelect, className, ...props }: UsePersonalScheduleProps) {
  if (!sources.length) return null;
  return (
    <div
      data-slot="use-personal-schedule"
      {...props}
      className={cn('flex flex-col gap-2 rounded-xl border border-brand bg-brand/10 p-3', className)}
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <CalendarDays className="size-4 shrink-0" aria-hidden /> É a mesma da sua escala pessoal?
      </p>
      {sources.map((s) => (
        <Button key={s.groupId} variant="outline" className="h-11 justify-start" onClick={() => onSelect(s.groupId)}>
          Usar {s.name} · <span className="num">{s.label}</span>
        </Button>
      ))}
    </div>
  );
}
