import type { ComponentProps } from 'react';
import { LegalPage } from './LegalPage';
import { TERMS_SECTIONS } from './termsSections';

/** Termos de Uso do Meu Plantão. */
export function TermsOfServiceView(props: Omit<ComponentProps<typeof LegalPage>, 'title' | 'sections' | 'current'>) {
  return (
    <LegalPage
      data-slot="terms-of-service-view"
      title="Termos de Uso"
      current="terms"
      sections={TERMS_SECTIONS}
      summary={
        <>
          <p>
            O Meu Plantão é um app gratuito para organizar escalas de plantão com os colegas. Ele ajuda, mas não
            substitui a escala oficial do hospital.
          </p>
          <p>
            Use dados verdadeiros, respeite a privacidade dos colegas e confirme trocas e plantões com a instituição.
          </p>
        </>
      }
      {...props}
    />
  );
}
