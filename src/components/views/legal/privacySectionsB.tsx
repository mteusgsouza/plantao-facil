import { LEGAL_CONTACT_EMAIL, TERMS_PATH, type LegalSection } from './legalInfo';
import Link from 'next/link';

/** Seções 6 a 11 da Política de Privacidade: segurança, retenção, direitos, cookies, crianças e alterações. */
export const PRIVACY_SECTIONS_B: LegalSection[] = [
  {
    id: 'seguranca',
    title: 'Armazenamento e segurança',
    body: (
      <>
        <p>
          A conexão com o app usa HTTPS. No banco de dados, o acesso é controlado linha a linha: cada pessoa só acessa o
          que tem permissão para ver. Chaves secretas nunca ficam no navegador.
        </p>
        <p>
          Nenhum sistema é 100% seguro, mas adotamos medidas razoáveis e corrigimos falhas assim que as identificamos.
        </p>
      </>
    ),
  },
  {
    id: 'retencao',
    title: 'Por quanto tempo guardamos e como excluir',
    body: (
      <>
        <p>
          Guardamos seus dados enquanto sua conta estiver ativa. Para excluir a conta e os dados, escreva para{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>. Alguns registros podem ser mantidos pelo
          prazo que a lei exigir.
        </p>
        <p>
          Você também pode revogar o acesso do app à sua conta Google a qualquer momento em{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          . Se você desligar a integração com o Google Agenda ou revogar o acesso, apagamos os eventos trazidos de lá.
        </p>
      </>
    ),
  },
  {
    id: 'direitos',
    title: 'Seus direitos',
    body: (
      <>
        <p>Pela LGPD (art. 18), você pode pedir:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade;</li>
          <li>portabilidade dos dados;</li>
          <li>eliminação dos dados tratados com base no seu consentimento;</li>
          <li>informação sobre com quem compartilhamos seus dados;</li>
          <li>informação sobre a possibilidade de não consentir e suas consequências;</li>
          <li>revogação do consentimento a qualquer momento.</li>
        </ul>
        <p>
          Para exercer qualquer direito, escreva para{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>. Respondemos em até 15 dias. Você também
          pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies e armazenamento local',
    body: (
      <p>
        Usamos apenas cookies essenciais, para manter você conectado, e o armazenamento local do navegador para guardar
        preferências, como o tema claro ou escuro, e os dados dos grupos de exemplo, separados por conta (a sua escala,
        as trocas entre colegas, as faltas, os atestados, as folgas, os extras e os seus compromissos ficam guardados na
        sua conta, no servidor, e só você vê os compromissos). Eles continuam no aparelho depois que você sai, para
        estarem lá quando você voltar; para apagá-los, limpe os dados do site no navegador. Não usamos cookies de
        publicidade nem de análise de comportamento.
      </p>
    ),
  },
  {
    id: 'criancas',
    title: 'Crianças e adolescentes',
    body: <p>O app não é destinado a menores de 18 anos e não coletamos dados de menores de forma intencional.</p>,
  },
  {
    id: 'alteracoes',
    title: 'Alterações desta política e contato',
    body: (
      <>
        <p>
          Podemos atualizar esta política, por exemplo quando lançarmos novas integrações. A data de atualização fica no
          topo da página e, em mudanças importantes, avisamos no app. Veja também os{' '}
          <Link href={TERMS_PATH}>Termos de Uso</Link>.
        </p>
        <p>
          Dúvidas: <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
      </>
    ),
  },
];
