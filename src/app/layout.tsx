import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Geist_Mono } from 'next/font/google';
import { ThemeProvider } from '@/lib/ui/theme-provider';
import { ServiceWorkerRegister } from '@/lib/pwa/ServiceWorkerRegister';
import { Toaster } from '@/components/ui/sonner';
import { MockStoreProvider } from '@/lib/mock/store';
import { THEME_COLORS } from '@/lib/ui/theme';
import './globals.css';

// --font-sans (texto) e --font-display (títulos/números grandes). Trocar a fonte apenas aqui.
const fontSans = Atkinson_Hyperlegible_Next({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-sans',
});
const fontDisplay = Atkinson_Hyperlegible_Next({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-display',
});
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  applicationName: 'Meu Plantão',
  title: { default: 'Meu Plantão', template: '%s · Meu Plantão' },
  description: 'Escalas de plantão, trocas e lotação para equipes de saúde.',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Meu Plantão', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      // next-themes põe a classe do tema no <html> antes de hidratar.
      suppressHydrationWarning
      className={`${fontSans.variable} ${fontDisplay.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ServiceWorkerRegister />
        <ThemeProvider>
          <MockStoreProvider>
            {children}
            <Toaster position="top-center" />
          </MockStoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
