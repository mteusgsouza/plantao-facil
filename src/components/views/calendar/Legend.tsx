'use client';

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

const ITEMS: { tone: Tone; label: string }[] = [
  { tone: 'day', label: 'Diurno (07h–19h)' },
  { tone: 'night', label: 'Noturno (19h–07h)' },
  { tone: 'swapped', label: 'Trocado' },
  { tone: 'absent', label: 'Falta' },
  { tone: 'medical', label: 'Atestado' },
  { tone: 'extra', label: 'Extra' },
  { tone: 'personal', label: 'Compromisso pessoal' },
];

/** Legenda de cores recolhível. */
export function Legend({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn('rounded-xl border bg-card text-sm', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Legenda de cores
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-2 px-3 pb-3">
          {ITEMS.map((i) => (
            <li key={i.tone} className="flex items-center gap-2 text-muted-foreground">
              <span className={cn('size-3 shrink-0 rounded-full', TONES[i.tone].dot)} aria-hidden />
              {i.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
