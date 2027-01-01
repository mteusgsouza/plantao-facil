'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ColorSwatchPicker } from '@/components/common/ColorSwatchPicker';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DEFAULT_CONTACT_COLOR, DEFAULT_CONTACT_ICON } from '@/lib/personal/contacts';
import { useMockStore } from '@/lib/mock/store';
import { CONTACT_ICONS, type ContactIcon, type GroupColor, type PersonalContact } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { CONTACT_ICON_COMPONENTS, CONTACT_ICON_LABEL, ContactAvatar } from './ContactAvatar';

export interface ContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ausente = colega novo. */
  contact?: PersonalContact;
  /** Chamado com o id do colega salvo (para já selecioná-lo numa troca). */
  onSaved?: (id: string) => void;
  className?: string;
}

function IconPicker({ value, onChange }: { value: ContactIcon; onChange: (i: ContactIcon) => void }) {
  return (
    <div role="radiogroup" aria-label="Ícone" data-slot="icon-picker" className="flex flex-wrap gap-2">
      {CONTACT_ICONS.map((i) => {
        const Icon = CONTACT_ICON_COMPONENTS[i];
        const on = i === value;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={CONTACT_ICON_LABEL[i]}
            data-selected={on ? '' : undefined}
            onClick={() => onChange(i)}
            className={cn(
              'flex size-11 items-center justify-center rounded-xl border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[selected]:border-primary data-[selected]:bg-primary/10',
            )}
          >
            <Icon className="size-5" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

function ContactForm({
  contact,
  onDone,
  onSaved,
}: {
  contact?: PersonalContact;
  onDone: () => void;
  onSaved?: (id: string) => void;
}) {
  const { saveContact, deleteContact } = useMockStore();
  const { busy, run } = useBusy();
  const [name, setName] = useState(contact?.name ?? '');
  const [color, setColor] = useState<GroupColor>(contact?.color ?? DEFAULT_CONTACT_COLOR);
  const [icon, setIcon] = useState<ContactIcon>(contact?.icon ?? DEFAULT_CONTACT_ICON);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () =>
    void run(async () => {
      const r = await saveContact({ id: contact?.id, name, color, icon });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível salvar.');
      toast.success(contact ? 'Colega atualizado' : 'Colega adicionado');
      if (r.id) onSaved?.(r.id);
      onDone();
    });
  const remove = () =>
    void run(async () => {
      if (!contact) return;
      const r = await deleteContact(contact.id);
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível apagar.');
      toast.success('Colega apagado');
      setConfirmDelete(false);
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <ContactAvatar icon={icon} color={color} className="size-12" />
          <FormField
            className="flex-1"
            label="Nome"
            inputProps={{
              value: name,
              maxLength: 60,
              onChange: (e) => setName(e.target.value),
              placeholder: 'Ex.: Ana',
            }}
          />
        </div>
        <ColorSwatchPicker value={color} onChange={setColor} label="Cor do colega" />
        <IconPicker value={icon} onChange={setIcon} />
      </div>
      <DialogFooter>
        {contact ? (
          <Button
            variant="outline"
            className="h-11 text-destructive"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
          >
            Apagar colega
          </Button>
        ) : null}
        <Button className="h-11" disabled={busy || !name.trim()} onClick={save}>
          Salvar colega
        </Button>
      </DialogFooter>
      {contact ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Apagar ${contact.name}?`}
          description="As trocas já registradas continuam no seu calendário, só que sem o nome."
          confirmLabel="Apagar colega"
          destructive
          busy={busy}
          onConfirm={remove}
        />
      ) : null}
    </>
  );
}

/** Criar, editar e apagar um colega de troca (P-09): nome livre, cor e ícone de um conjunto fechado. Só o dono vê. */
export function ContactDialog({ open, onOpenChange, contact, onSaved, className }: ContactDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="contact-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>{contact ? 'Editar colega' : 'Adicionar colega'}</DialogTitle>
          <DialogDescription>
            É só um nome para você lembrar com quem trocou. Só você vê, e a pessoa não recebe nada.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ContactForm
            key={contact?.id ?? 'new'}
            contact={contact}
            onDone={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
