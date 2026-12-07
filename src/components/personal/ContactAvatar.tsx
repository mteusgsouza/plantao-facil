import {
  Briefcase,
  Coffee,
  Flower2,
  Heart,
  House,
  type LucideIcon,
  Shield,
  Smile,
  Star,
  Stethoscope,
  User,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import type { ContactIcon, GroupColor } from '@/lib/types';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Conjunto fechado de ícones dos contatos pessoais (o banco só aceita estes nomes). */
export const CONTACT_ICON_COMPONENTS: Record<ContactIcon, LucideIcon> = {
  user: User,
  heart: Heart,
  star: Star,
  stethoscope: Stethoscope,
  smile: Smile,
  briefcase: Briefcase,
  house: House,
  coffee: Coffee,
  shield: Shield,
  flower: Flower2,
};

export const CONTACT_ICON_LABEL: Record<ContactIcon, string> = {
  user: 'Pessoa',
  heart: 'Coração',
  star: 'Estrela',
  stethoscope: 'Estetoscópio',
  smile: 'Sorriso',
  briefcase: 'Maleta',
  house: 'Casa',
  coffee: 'Café',
  shield: 'Escudo',
  flower: 'Flor',
};

export interface ContactAvatarProps extends Omit<ComponentProps<'span'>, 'color'> {
  icon: ContactIcon;
  color: GroupColor;
  classNames?: Partial<Record<'root' | 'icon', string>>;
}

/** Bolinha do contato pessoal: o ícone escolhido sobre a cor escolhida (tokens `--grp-*`). */
export function ContactAvatar({ icon, color, className, classNames, style, ...props }: ContactAvatarProps) {
  const Icon = CONTACT_ICON_COMPONENTS[icon];
  const vars = groupColorVars(color);
  return (
    <span
      data-slot="contact-avatar"
      data-color={color}
      aria-hidden
      {...props}
      style={{ backgroundColor: vars.soft, color: vars.fg, ...style }}
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', classNames?.root, className)}
    >
      <Icon className={cn('size-5', classNames?.icon)} />
    </span>
  );
}
