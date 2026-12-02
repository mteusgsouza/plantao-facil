import type { Metadata } from 'next';
import { LandingView } from '@/components/views/landing/LandingView';

const TITLE = 'Meu Plantão — escala de plantão para equipes de saúde';
const DESCRIPTION =
  'O Meu Plantão é um aplicativo gratuito para profissionais e equipes de saúde organizarem a escala de plantões: veja seus plantões, troque com colegas, peça folga ou extra e acompanhe quem está de plantão.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  applicationName: 'Meu Plantão',
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', locale: 'pt_BR', siteName: 'Meu Plantão' },
};

export default function Home() {
  return <LandingView />;
}
