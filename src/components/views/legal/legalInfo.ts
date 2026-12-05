/** Dados das páginas legais num só lugar: troque aqui o contato, o endereço ou a data da última revisão. */
export const APP_NAME = 'Meu Plantão';
export const APP_URL = 'https://meu-plantao.mateusgsouza.com.br';
export const LEGAL_CONTACT_EMAIL = 'mteus.g.souza@gmail.com';
export const LAST_UPDATED = '5 de dezembro de 2026';

export const PRIVACY_PATH = '/privacy-policy';
export const TERMS_PATH = '/terms-of-service';

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}
