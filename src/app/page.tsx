import type { Metadata } from 'next';
import { LandingView } from '@/components/views/landing/LandingView';

const TITLE = 'Meu Plantão — escala de plantão sem planilha';
const DESCRIPTION =
  'Veja sua escala, troque plantões com colegas e acompanhe a lotação do grupo. Grátis para equipes de saúde.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', locale: 'pt_BR', siteName: 'Meu Plantão' },
};

export default function Home() {
  return <LandingView />;
}
