import type { ComponentProps } from 'react';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';

export interface StepNameProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  name: string;
  onChange: (name: string) => void;
}

/** Passo "Como quer chamar essa escala?" (escala pessoal nova, P-09): o nome distingue os empregos. */
export function StepName({ name, onChange, className, ...props }: StepNameProps) {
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
    </div>
  );
}
