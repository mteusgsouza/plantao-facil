'use client';

import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import { useEffect, type ReactNode } from 'react';
import { THEME_COLORS } from '@/lib/ui/theme';

/** Mantém a barra do navegador/PWA na cor do tema escolhido (o `<meta>` estático só conhece o tema do sistema). */
function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const color = resolvedTheme === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color));
  }, [resolvedTheme]);
  return null;
}

/** Tema Sistema / Claro / Escuro: classe `.dark` no `<html>`, escolha salva no aparelho (localStorage). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ThemeColorSync />
      {children}
    </NextThemesProvider>
  );
}
