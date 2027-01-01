'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { FormField, type FormFieldProps } from '@/components/common/FormField';
import { Input } from '@/components/ui/input';
import { cleanCode } from '@/lib/auth/emailAuth';
import { cn } from '@/lib/utils';

interface AuthFieldProps extends Omit<FormFieldProps, 'label' | 'onChange' | 'children' | 'inputProps'> {
  value: string;
  onValueChange: (value: string) => void;
  autoFocus?: boolean;
}

export function EmailField({ value, onValueChange, autoFocus, className, ...props }: AuthFieldProps) {
  return (
    <FormField
      label="E-mail"
      {...props}
      className={cn(className)}
      inputProps={{
        type: 'email',
        name: 'email',
        inputMode: 'email',
        autoComplete: 'email',
        autoCapitalize: 'none',
        spellCheck: false,
        autoFocus,
        value,
        onChange: (e) => onValueChange(e.target.value),
      }}
    />
  );
}

export interface PasswordFieldProps extends AuthFieldProps {
  label?: string;
  autoComplete: 'current-password' | 'new-password';
}

/** Senha com botão de mostrar/ocultar. */
export function PasswordField({
  label = 'Senha',
  value,
  onValueChange,
  autoFocus,
  autoComplete,
  className,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <FormField label={label} {...props} className={cn(className)}>
      {(control) => (
        <div data-slot="password-control" className="relative">
          <Input
            {...control}
            type={visible ? 'text' : 'password'}
            name="password"
            autoComplete={autoComplete}
            autoCapitalize="none"
            spellCheck={false}
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            className="h-11 pr-11"
          />
          <button
            type="button"
            aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            className="absolute inset-y-0 right-0 flex size-11 items-center justify-center rounded-lg text-muted-foreground"
          >
            <Icon className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </FormField>
  );
}

export function CodeField({ value, onValueChange, autoFocus, className, ...props }: AuthFieldProps) {
  const inputProps: ComponentProps<typeof Input> = {
    name: 'code',
    inputMode: 'numeric',
    autoComplete: 'one-time-code',
    autoFocus,
    value,
    onChange: (e) => onValueChange(cleanCode(e.target.value)),
    className: 'num text-lg tracking-widest',
  };
  return <FormField label="Código de 6 números" {...props} className={cn(className)} inputProps={inputProps} />;
}
