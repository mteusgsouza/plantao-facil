'use client';

import Link from 'next/link';
import { Settings2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { VacationDialog } from '@/components/personal/VacationDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import type { PersonalScheduleRow } from '@/lib/mock/scheduleSelectors';
import { patternSummary } from '@/lib/schedule/patternSummary';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { PersonalSettingsDialog } from './PersonalSettingsDialog';

export interface PersonalScheduleCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  row: PersonalScheduleRow;
  busy?: boolean;
  onEnd: (groupId: string) => void;
  onDelete: (groupId: string) => void;
  classNames?: Partial<Record<'root' | 'header' | 'current' | 'actions', string>>;
}

/** Uma escala pessoal em "Minhas escalas" (P-09): resumo, mudar, encerrar, excluir e ajustes. Só o dono vê (V-08). */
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
  const [confirm, setConfirm] = useState<'end' | 'delete' | null>(null);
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
      <div className={cn('flex flex-col gap-2 sm:flex-row sm:flex-wrap', classNames?.actions)}>
        <Link
          href={`/escala/nova?personal=${group.id}`}
          className={cn(buttonVariants({ variant: pattern ? 'outline' : 'default' }), 'h-11 sm:flex-1')}
        >
          {pattern ? 'Mudar escala' : 'Cadastrar escala'}
        </Link>
        {pattern ? (
          <Button variant="outline" className="h-11 sm:flex-1" disabled={busy} onClick={() => setVacation(true)}>
            Marcar férias
          </Button>
        ) : null}
        {pattern ? (
          <Button variant="outline" className="h-11 sm:flex-1" disabled={busy} onClick={() => setConfirm('end')}>
            Encerrar
          </Button>
        ) : null}
        <Button
          variant="outline"
          className="h-11 text-destructive sm:flex-1"
          disabled={busy}
          onClick={() => setConfirm('delete')}
        >
          Excluir
        </Button>
      </div>
      <VacationDialog open={vacation} onOpenChange={setVacation} groupId={group.id} />
      <PersonalSettingsDialog group={group} open={settings} onOpenChange={setSettings} />
      <ConfirmDialog
        open={confirm === 'end'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Encerrar ${group.name}?`}
        description="Os plantões futuros desta escala somem do seu calendário. Os que já passaram ficam no histórico."
        confirmLabel="Encerrar escala pessoal"
        destructive
        busy={busy}
        onConfirm={() => {
          setConfirm(null);
          onEnd(group.id);
        }}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Excluir ${group.name}?`}
        description="A escala some por completo, com os plantões, folgas e trocas registradas nela. Não dá para desfazer."
        confirmLabel="Excluir escala"
        destructive
        busy={busy}
        onConfirm={() => {
          setConfirm(null);
          onDelete(group.id);
        }}
      />
    </li>
  );
}
