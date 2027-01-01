'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface FormFieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

export interface FormFieldProps extends Omit<ComponentProps<'div'>, 'children'> {
  label: string;
  hint?: string;
  error?: string;
  /** Props do `Input` padrão (44px de altura), usado quando não há `children`. */
  inputProps?: Omit<ComponentProps<typeof Input>, 'id'>;
  /** Controle próprio: recebe `id`/`aria-*` para associar ao rótulo. Sem isso, renderiza um `Input`. */
  children?: ReactNode | ((control: FormFieldControlProps) => ReactNode);
  classNames?: Partial<Record<'root' | 'label' | 'input' | 'hint' | 'error', string>>;
}

function FieldNote({
  id,
  error,
  hint,
  classNames,
}: Pick<FormFieldProps, 'error' | 'hint' | 'classNames'> & { id: string }) {
  const note = error ?? hint;
  if (!note) return null;
  return (
    <p
      id={id}
      data-slot={error ? 'form-field-error' : 'form-field-hint'}
      role={error ? 'alert' : undefined}
      className={cn(
        'text-xs',
        error ? 'text-destructive' : 'text-muted-foreground',
        error ? classNames?.error : classNames?.hint,
      )}
    >
      {note}
    </p>
  );
}

/** Campo de formulário: rótulo + controle (Input 44px por padrão) + dica/erro; associa `htmlFor`/`id` via `useId`. */
export function FormField({
  label,
  hint,
  error,
  inputProps,
  children,
  className,
  classNames,
  ...props
}: FormFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const describedBy = hint || error ? noteId : undefined;
  const control: FormFieldControlProps = {
    id,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
  };
  const custom = typeof children === 'function' ? children(control) : children;
  const input = custom ?? (
    <Input {...control} {...inputProps} className={cn('h-11', classNames?.input, inputProps?.className)} />
  );
  return (
    <div
      data-slot="form-field"
      data-invalid={error ? '' : undefined}
      {...props}
      className={cn('space-y-1.5', classNames?.root, className)}
    >
      <Label data-slot="form-field-label" htmlFor={id} className={classNames?.label}>
        {label}
      </Label>
      {input}
      <FieldNote id={noteId} error={error} hint={hint} classNames={classNames} />
    </div>
  );
}
