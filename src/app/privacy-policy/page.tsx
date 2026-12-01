import type { Metadata } from 'next';
import { PrivacyPolicyView } from '@/components/views/legal/PrivacyPolicyView';

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description:
    'Como o Meu Plantão coleta, usa e protege seus dados, incluindo os dados da sua conta Google, conforme a LGPD.',
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyView />;
}
