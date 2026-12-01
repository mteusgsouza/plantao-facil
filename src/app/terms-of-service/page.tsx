import type { Metadata } from 'next';
import { TermsOfServiceView } from '@/components/views/legal/TermsOfServiceView';

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description: 'Regras de uso do Meu Plantão, app gratuito para organizar escalas de plantão, trocas e folgas.',
};

export default function TermsOfServicePage() {
  return <TermsOfServiceView />;
}
