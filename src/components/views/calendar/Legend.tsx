'use client';

import { ChevronDown, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { groupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { groupColorVars, PERSONAL_COLOR, TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

const MARKS: { tone: Tone; label: string }[] = [
  { tone: 'swapped', label: 'Trocado' },
  { tone: 'absent', label: 'Falta' },
  { tone: 'medical', label: 'Atestado' },
  { tone: 'extra', label: 'Extra' },
  { tone: 'off', label: 'Folga' },
  { tone: 'vacation', label: 'Férias' },
];

/** Legenda recolhível: cor = atividade; ícone = turno. */
export function Legend({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { state, currentUserId } = useMockStore();
  const groups = groupsForUser(state, currentUserId);
  return (
    <div className={cn('rounded-xl border bg-card text-sm', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Legenda
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? (
        <div className="space-y-3 px-3 pb-3">
          <section>
            <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Atividades</h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-muted-foreground">
              {groups.map((g) => (
                <li key={g.id} className="flex items-center gap-2">
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: groupColorVars(g.color).strong }}
                    aria-hidden
                  />
                  {g.name}
                </li>
              ))}
              <li className="flex items-center gap-2">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: PERSONAL_COLOR }}
                  aria-hidden
                />
                Compromisso pessoal
              </li>
            </ul>
          </section>
          <section>
            <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Ícones</h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-muted-foreground">
              <li className="flex items-center gap-2">
                <Sun className="size-3.5 shrink-0" aria-hidden /> Diurno (07h–19h)
              </li>
              <li className="flex items-center gap-2">
                <Moon className="size-3.5 shrink-0" aria-hidden /> Noturno (19h–07h)
              </li>
              <li className="flex items-center gap-2">
                <span
                  className="w-3.5 shrink-0 text-center text-[10px] leading-none font-bold text-foreground num"
                  aria-hidden
                >
                  24h
                </span>{' '}
                Plantão de 24h ou mais
              </li>
              <li className="flex items-center gap-2">
                <span
                  className="size-3 shrink-0 rounded-full border border-dashed border-muted-foreground/60"
                  aria-hidden
                />
                Passado adiante
              </li>
              {MARKS.map((i) => (
                <li key={i.tone} className="flex items-center gap-2">
                  <span className={cn('size-3 shrink-0 rounded-full', TONES[i.tone].dot)} aria-hidden />
                  {i.label}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}
