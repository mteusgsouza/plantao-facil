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
  /** `undefined` = a pessoa preferiu não informar. */
  onChange: (contactId: string | undefined) => void;
  onCreate: () => void;
  /** Título visível acima da lista (também vira o nome do grupo para leitores de tela). */
  label?: string;
  classNames?: Partial<Record<'root' | 'label' | 'empty' | 'row' | 'create', string>>;
}

/** Com quem a pessoa trocou (opcional, uma só), com atalho para adicionar um colega. Começa em "Não informar". */
export function ContactPicker({
  contacts,
  value,
  onChange,
  onCreate,
  label = 'Com quem você trocou? (opcional)',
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
          Se quiser lembrar com quem trocou, adicione o nome. Só você vê.
        </p>
      ) : (
        <SelectableRow
          mode="radio"
          checked={!value}
          onCheckedChange={() => onChange(undefined)}
          title="Não informar"
          className={classNames?.row}
        />
      )}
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
        <Plus aria-hidden /> Adicionar colega
      </Button>
    </div>
  );
}
