import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Geist_Mono } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { MockStoreProvider } from '@/lib/mock/store';
import './globals.css';

// --font-sans (texto) e --font-display (títulos/números grandes). Trocar a fonte apenas aqui.
const fontSans = Atkinson_Hyperlegible_Next({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-sans' });
const fontDisplay = Atkinson_Hyperlegible_Next({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-display' });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Escala', template: '%s · Escala' },
  description: 'Escalas de plantão, trocas e lotação para equipes de saúde.',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Escala', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#4338ca' },
    { media: '(prefers-color-scheme: dark)', color: '#1e1b4b' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${fontSans.variable} ${fontDisplay.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <MockStoreProvider>
          {children}
          <Toaster position="top-center" />
        </MockStoreProvider>
      </body>
    </html>
  );
}
