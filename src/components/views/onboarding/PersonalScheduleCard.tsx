'use client';

import Link from 'next/link';
import { Settings2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { VacationDialog } from '@/components/personal/VacationDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import type { PersonalScheduleRow } from '@/lib/mock/scheduleSelectors';
import { patternSummary } from '@/lib/schedule/patternSummary';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { PersonalSettingsDialog } from './PersonalSettingsDialog';
import { RemoveScheduleDialog } from './RemoveScheduleDialog';

export interface PersonalScheduleCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  row: PersonalScheduleRow;
  busy?: boolean;
  onEnd: (groupId: string) => void;
  onDelete: (groupId: string) => void;
  classNames?: Partial<Record<'root' | 'header' | 'current' | 'actions', string>>;
}

/** Uma escala pessoal em "Minhas escalas" (P-09): resumo, mudar, férias, remover e ajustes. Só o dono vê (V-08). */
export function PersonalScheduleCard({
  row,
  busy,
  onEnd,
  onDelete,
  className,
  classNames,
  ...props
}: PersonalScheduleCardProps) {
  const { group, pattern } = row;
  const [removing, setRemoving] = useState(false);
  const [settings, setSettings] = useState(false);
  const [vacation, setVacation] = useState(false);
  return (
    <li
      data-slot="personal-schedule-card"
      data-has-pattern={pattern ? '' : undefined}
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border bg-card p-4', classNames?.root, className)}
    >
      <div className={cn('flex items-center gap-2', classNames?.header)}>
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: groupColorVars(group.color).strong }}
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-base font-semibold">{group.name}</h2>
          <p className="text-xs text-muted-foreground">Escala pessoal · só você vê</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={`Ajustes de ${group.name}`}
          onClick={() => setSettings(true)}
        >
          <Settings2 aria-hidden />
        </Button>
      </div>
      <p data-slot="personal-schedule-current" className={cn('text-sm', classNames?.current)}>
        <span className="block text-xs text-muted-foreground">Escala atual</span>
        {pattern ? (
          <span className="font-medium num">{patternSummary(pattern)}</span>
        ) : (
          <span className="text-muted-foreground">Sem escala cadastrada</span>
        )}
      </p>
      <div className={cn('grid grid-cols-2 gap-2', classNames?.actions)}>
        <Link
          href={`/escala/nova?personal=${group.id}`}
          className={cn(
            buttonVariants({ variant: pattern ? 'outline' : 'default' }),
            pattern ? 'h-11' : 'col-span-full h-11',
          )}
        >
          {pattern ? 'Mudar escala' : 'Cadastrar escala'}
        </Link>
        {pattern ? (
          <Button variant="outline" className="h-11" disabled={busy} onClick={() => setVacation(true)}>
            Marcar férias
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className="col-span-full h-11 text-muted-foreground"
          disabled={busy}
          onClick={() => setRemoving(true)}
        >
          Remover escala
        </Button>
      </div>
      <VacationDialog open={vacation} onOpenChange={setVacation} groupId={group.id} />
      <PersonalSettingsDialog group={group} open={settings} onOpenChange={setSettings} />
      <RemoveScheduleDialog
        open={removing}
        onOpenChange={setRemoving}
        name={group.name}
        canEnd={!!pattern}
        busy={busy}
        onEnd={() => onEnd(group.id)}
        onDelete={() => onDelete(group.id)}
      />
    </li>
  );
}
