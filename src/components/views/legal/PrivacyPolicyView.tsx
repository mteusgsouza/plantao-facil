import type { ComponentProps } from 'react';
import { LegalPage } from './LegalPage';
import { PRIVACY_SECTIONS_A } from './privacySectionsA';
import { PRIVACY_SECTIONS_B } from './privacySectionsB';

const SECTIONS = [...PRIVACY_SECTIONS_A, ...PRIVACY_SECTIONS_B];

/** Política de Privacidade (LGPD e política de dados de usuário das APIs do Google). */
export function PrivacyPolicyView(props: Omit<ComponentProps<typeof LegalPage>, 'title' | 'sections' | 'current'>) {
  return (
    <LegalPage
      data-slot="privacy-policy-view"
      title="Política de Privacidade"
      current="privacy"
      sections={SECTIONS}
      summary={
        <>
          <p>
            Você entra com o Google ou com e-mail e senha, e nós guardamos só o que o app precisa para organizar
            plantões, trocas, folgas e extras com o seu grupo.
          </p>
          <p>
            Não vendemos seus dados, não mostramos anúncios e não usamos suas informações para treinar inteligência
            artificial. Sua agenda pessoal, inclusive o que vier do Google Agenda, só você vê: nem o gerente tem acesso.
          </p>
          <p>Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento, por e-mail.</p>
        </>
      }
      {...props}
    />
  );
}
