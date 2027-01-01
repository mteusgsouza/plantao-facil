import type { ComponentProps } from 'react';
import { FixHint } from '@/components/common/FixHint';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';

export interface StepNameProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  name: string;
  /** Escala da pessoa que já tem esse nome: oferece mudar aquela em vez de criar outra. */
  existing?: { id: string; name: string };
  onChange: (name: string) => void;
}

/** Passo "Como quer chamar essa escala?" (escala pessoal nova, P-09): o nome distingue os empregos. */
export function StepName({ name, existing, onChange, className, ...props }: StepNameProps) {
  return (
    <div data-slot="step-name" {...props} className={cn('space-y-3', className)}>
      <FormField
        label="Nome da escala"
        hint="Só você vê. Ex.: Hospital Santa Rita, Clínica da Zona Sul."
        inputProps={{
          value: name,
          maxLength: 80,
          autoComplete: 'off',
          placeholder: 'Ex.: Hospital Santa Rita',
          onChange: (e) => onChange(e.target.value),
        }}
      />
      {existing ? (
        <FixHint actionLabel={`Mudar a escala ${existing.name}`} href={`/escala/nova?personal=${existing.id}`}>
          Você já tem uma escala com esse nome. Para corrigir o dia ou o horário, mude a que já existe.
        </FixHint>
      ) : null}
    </div>
  );
}
