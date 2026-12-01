'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './SegmentedControl';

export type ThemeChoice = 'system' | 'light' | 'dark';

const OPTIONS: SegmentedOption<ThemeChoice>[] = [
  { value: 'system', label: 'Sistema', icon: <Monitor className="size-4" /> },
  { value: 'light', label: 'Claro', icon: <Sun className="size-4" /> },
  { value: 'dark', label: 'Escuro', icon: <Moon className="size-4" /> },
];

const noop = () => () => {};

/** No servidor o tema salvo ainda não é conhecido: só marca a opção depois de montar no navegador. */
function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

export type ThemePickerProps = Omit<SegmentedControlProps<ThemeChoice>, 'value' | 'onChange' | 'options' | 'label'> & {
  label?: string;
};

/** Escolha do tema do app: Sistema (segue o aparelho), Claro ou Escuro. */
export function ThemePicker({ label = 'Tema', ...props }: ThemePickerProps) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const value = (mounted ? (theme as ThemeChoice | undefined) : undefined) ?? 'system';
  return (
    <SegmentedControl
      data-slot="theme-picker"
      label={label}
      value={value}
      onChange={setTheme}
      options={OPTIONS}
      {...props}
    />
  );
}
