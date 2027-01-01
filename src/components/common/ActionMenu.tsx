'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/** Uma ação da tela, para mostrar como botão (`ActionButton`) ou dentro de um menu (`ActionMenu`). */
export interface ActionItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Leva a outra tela (em vez de `onSelect`). */
  href?: string;
  onSelect?: () => void;
}

export interface ActionButtonProps extends Omit<ComponentProps<typeof Button>, 'children' | 'onClick'> {
  action: ActionItem;
}

/** A ação como botão de 44px (ou link com cara de botão, se tiver `href`). */
export function ActionButton({ action, variant = 'outline', className, ...props }: ActionButtonProps) {
  const { icon: Icon, label, href, onSelect } = action;
  if (href)
    return (
      <Link
        data-slot="action-button"
        href={href}
        className={cn(buttonVariants({ variant }), 'h-11 min-w-0', className)}
      >
        <Icon aria-hidden /> <span className="truncate">{label}</span>
      </Link>
    );
  return (
    <Button
      data-slot="action-button"
      variant={variant}
      {...props}
      className={cn('h-11 min-w-0', className)}
      onClick={onSelect}
    >
      <Icon aria-hidden /> <span className="truncate">{label}</span>
    </Button>
  );
}

export interface ActionMenuProps extends Omit<ComponentProps<typeof Button>, 'children'> {
  items: ActionItem[];
  /** Conteúdo do botão que abre o menu (ícone e/ou texto). Só ícone pede `aria-label`. */
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  classNames?: Partial<Record<'root' | 'content' | 'item', string>>;
}

/** Ações secundárias guardadas num botão só, para a tela não virar uma pilha de botões. Itens com 44px. */
export function ActionMenu({
  items,
  children,
  align = 'end',
  variant = 'outline',
  className,
  classNames,
  ...props
}: ActionMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            data-slot="action-menu"
            variant={variant}
            {...props}
            className={cn('h-11', classNames?.root, className)}
          />
        }
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={cn('w-auto min-w-56', classNames?.content)}>
        {items.map(({ key, label, icon: Icon, href, onSelect }) => (
          <DropdownMenuItem
            key={key}
            className={cn('min-h-11 gap-2.5 px-3', classNames?.item)}
            onClick={onSelect}
            render={href ? <Link href={href} /> : undefined}
          >
            <Icon aria-hidden /> {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
