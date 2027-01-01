'use client';

import { Plus } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import type { PersonalContact } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ContactAvatar } from './ContactAvatar';
import { ContactDialog } from './ContactDialog';

/** "Colegas de troca" em Minhas escalas (P-09): quem aparece nas trocas pessoais. Criar, editar e apagar; só o dono vê. */
export function ContactsCard({ className, ...props }: Omit<ComponentProps<'section'>, 'children'>) {
  const { state } = useMockStore();
  const [editing, setEditing] = useState<PersonalContact | 'new' | null>(null);
  return (
    <section
      data-slot="contacts-card"
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border bg-card p-4', className)}
    >
      <div>
        <h2 className="font-display text-base font-semibold">Colegas de troca</h2>
        <p className="text-xs text-muted-foreground">
          Nomes para lembrar com quem você trocou plantão. Só você vê, e as pessoas não recebem nada.
        </p>
      </div>
      {state.contacts.length ? (
        <ul className="flex flex-col gap-1">
          {state.contacts.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                data-slot="contact-row"
                onClick={() => setEditing(c)}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left hover:bg-muted"
              >
                <ContactAvatar icon={c.icon} color={c.color} />
                <span className="text-sm font-medium">{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button variant="outline" className="h-11" onClick={() => setEditing('new')}>
        <Plus aria-hidden /> Adicionar colega
      </Button>
      <ContactDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        contact={editing && editing !== 'new' ? editing : undefined}
      />
    </section>
  );
}
