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
  classNames?: Partial<Record<'root' | 'row' | 'create', string>>;
}

/** Escolha de um contato pessoal (uma só) com atalho para criar um novo. */
export function ContactPicker({
  contacts,
  value,
  onChange,
  onCreate,
  className,
  classNames,
  ...props
}: ContactPickerProps) {
  return (
    <div
      data-slot="contact-picker"
      role="radiogroup"
      aria-label="Com quem foi a troca"
      {...props}
      className={cn('flex flex-col gap-2', classNames?.root, className)}
    >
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
        <Plus aria-hidden /> Novo contato
      </Button>
    </div>
  );
}
