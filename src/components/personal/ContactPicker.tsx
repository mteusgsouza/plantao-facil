'use client';

import { Plus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { SelectableRow } from '@/components/common/SelectableRow';
import { Button } from '@/components/ui/button';
import type { PersonalContact } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ContactAvatar } from './ContactAvatar';

export interface ContactPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  contacts: PersonalContact[];
  value?: string;
  onChange: (contactId: string) => void;
  onCreate: () => void;
  /** Título visível acima da lista (também vira o nome do grupo para leitores de tela). */
  label?: string;
  classNames?: Partial<Record<'root' | 'label' | 'empty' | 'row' | 'create', string>>;
}

/** Escolha de um contato pessoal (uma só) com atalho para criar um novo; sem contatos, explica que precisa cadastrar. */
export function ContactPicker({
  contacts,
  value,
  onChange,
  onCreate,
  label = 'Com quem você trocou?',
  className,
  classNames,
  ...props
}: ContactPickerProps) {
  return (
    <div
      data-slot="contact-picker"
      role="radiogroup"
      aria-label={label}
      {...props}
      className={cn('flex flex-col gap-2', classNames?.root, className)}
    >
      <p data-slot="contact-picker-label" className={cn('text-sm font-medium', classNames?.label)}>
        {label}
      </p>
      {contacts.length === 0 ? (
        <p data-slot="contact-picker-empty" className={cn('text-sm text-muted-foreground', classNames?.empty)}>
          Cadastre a pessoa com quem trocou. Só você vê seus contatos.
        </p>
      ) : null}
      {contacts.map((c) => (
        <SelectableRow
          key={c.id}
          mode="radio"
          checked={c.id === value}
          onCheckedChange={() => onChange(c.id)}
          media={<ContactAvatar icon={c.icon} color={c.color} />}
          title={c.name}
          className={classNames?.row}
        />
      ))}
      <Button variant="outline" className={cn('h-11', classNames?.create)} onClick={onCreate}>
        <Plus aria-hidden /> {contacts.length === 0 ? 'Cadastrar contato' : 'Novo contato'}
      </Button>
    </div>
  );
}
