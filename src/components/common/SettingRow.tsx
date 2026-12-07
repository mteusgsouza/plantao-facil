'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface SettingRowProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: string;
  description?: string;
  /** Ícone opcional em caixa arredondada à esquerda. */
  icon?: ReactNode;
  /** `id` do controle: o título vira `<label>` dele. Sem isso o título é um parágrafo. */
  htmlFor?: string;
  /** `plain`: linha dentro de um cartão (com divisores). `card`: cartão próprio. */
  variant?: 'plain' | 'card';
  classNames?: Partial<Record<'root' | 'icon' | 'text' | 'title' | 'description' | 'control', string>>;
  /** Controle livre (select, switch, botão…), alinhado à direita. */
  children: ReactNode;
}

/** Linha de configuração: ícone? + título + descrição + controle livre à direita. */
export function SettingRow({
  title,
  description,
  icon,
  htmlFor,
  variant = 'plain',
  children,
  className,
  classNames,
  ...props
}: SettingRowProps) {
  const card = variant === 'card';
  const titleClass = cn(card ? 'text-base font-semibold' : 'text-sm font-medium', classNames?.title);
  return (
    <div
      data-slot="setting-row"
      data-variant={variant}
      {...props}
      className={cn(
        'flex gap-3',
        card ? 'items-start rounded-xl border bg-card p-4' : 'min-h-14 items-center py-3',
        classNames?.root,
        className,
      )}
    >
      {icon ? (
        <span
          data-slot="setting-row-icon"
          className={cn(
            'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary',
            classNames?.icon,
          )}
        >
          {icon}
        </span>
      ) : null}
      <div data-slot="setting-row-text" className={cn('min-w-0 flex-1', classNames?.text)}>
        {htmlFor ? (
          <Label data-slot="setting-row-title" htmlFor={htmlFor} className={titleClass}>
            {title}
          </Label>
        ) : (
          <p data-slot="setting-row-title" className={titleClass}>
            {title}
          </p>
        )}
        {description ? (
          <p
            data-slot="setting-row-description"
            className={cn('text-muted-foreground', card ? 'mt-1 text-sm' : 'mt-0.5 text-xs', classNames?.description)}
          >
            {description}
          </p>
        ) : null}
      </div>
      <div
        data-slot="setting-row-control"
        className={cn('flex shrink-0 items-center', card && 'mt-1', classNames?.control)}
      >
        {children}
      </div>
    </div>
  );
}

export interface SettingSwitchRowProps extends Omit<SettingRowProps, 'children' | 'htmlFor' | 'onChange'> {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  disabled?: boolean;
}

/** `SettingRow` com `Switch` (título associado ao interruptor; `data-state` on/off na raiz). */
export function SettingSwitchRow({ checked, onCheckedChange, disabled, ...props }: SettingSwitchRowProps) {
  const id = useId();
  return (
    <SettingRow {...props} htmlFor={id} data-state={checked ? 'on' : 'off'}>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-label={props.title}
      />
    </SettingRow>
  );
}
