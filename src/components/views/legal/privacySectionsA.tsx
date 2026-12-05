import { APP_NAME, LEGAL_CONTACT_EMAIL, type LegalSection } from './legalInfo';
import { PRIVACY_GOOGLE_SECTION } from './privacyGoogleSection';

/** Seções 1 a 5 da Política de Privacidade: quem somos, dados, dados do Google, finalidades e compartilhamento. */
export const PRIVACY_SECTIONS_A: LegalSection[] = [
  {
    id: 'quem-somos',
    title: 'Quem somos',
    body: (
      <>
        <p>
          O {APP_NAME} é um aplicativo para organizar escalas de plantão, trocas, folgas e extras entre colegas. Ele é
          operado por uma pessoa física, responsável pelo aplicativo, que é a controladora dos dados pessoais tratados
          aqui, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
        </p>
        <p>
          Esse mesmo contato atua como Encarregado pelo tratamento de dados (DPO):{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
      </>
    ),
  },
  {
    id: 'dados-coletados',
    title: 'Quais dados coletamos',
    body: (
      <ul>
        <li>
          <strong>Login com Google:</strong> nome, e-mail, foto de perfil e o identificador da sua conta Google.
        </li>
        <li>
          <strong>Preferências do perfil:</strong> fuso horário e horário de silêncio das notificações.
        </li>
        <li>
          <strong>Dados de escala que você ou o seu grupo informam:</strong> grupos de que participa, sua função (membro
          ou gerente), sua escala e horários, plantões, trocas, folgas, plantões extras e faltas.
        </li>
        <li>
          <strong>Atestados:</strong> quando você registra uma falta com atestado, podemos guardar o arquivo anexado.
          Ele é <strong>dado de saúde</strong>, considerado sensível pela LGPD (art. 11). É usado somente para registrar
          a ausência no grupo e só aparece para você e para os gerentes do grupo.
        </li>
        <li>
          <strong>Agenda pessoal:</strong> os compromissos que você cadastra no app e, se você ligar a integração, os
          eventos trazidos do seu Google Agenda (título, data, horário e local). Os compromissos que você cadastra ficam
          guardados na sua conta, no nosso servidor. Só você vê. Ninguém mais tem acesso, nem o gerente, e eles não
          deixam você “indisponível” para o grupo. Servem para mostrar tudo junto no seu calendário e para avisar você,
          antes de aceitar uma troca ou extra, que já tem outro compromisso no mesmo horário.
        </li>
        <li>
          <strong>Notificações:</strong> o histórico das notificações e, se você ativar o aviso no aparelho, a inscrição
          de push (um endereço técnico fornecido pelo seu navegador).
        </li>
        <li>
          <strong>Dados técnicos mínimos:</strong> cookies de sessão do login e registros de acesso (logs) mantidos
          pelos provedores de hospedagem.
        </li>
      </ul>
    ),
  },
  PRIVACY_GOOGLE_SECTION,
  {
    id: 'finalidades',
    title: 'Para que usamos os dados e em que base legal',
    body: (
      <ul>
        <li>
          <strong>Entrar, manter sua conta e organizar plantões, trocas, folgas e extras:</strong> execução do contrato
          de uso do app (art. 7º, V).
        </li>
        <li>
          <strong>Segurança, prevenção a abusos e melhoria do serviço:</strong> legítimo interesse (art. 7º, IX), sempre
          com o mínimo de dados.
        </li>
        <li>
          <strong>Notificações push e integração com o Google Agenda:</strong> seu consentimento (art. 7º, I), que você
          pode retirar a qualquer momento.
        </li>
        <li>
          <strong>Atestados (dado de saúde):</strong> uso restrito a registrar a ausência no grupo, com base no seu
          consentimento específico ao anexar o arquivo e, quando necessário, no exercício regular de direitos e na
          tutela da saúde (art. 11).
        </li>
        <li>
          <strong>Obrigações legais:</strong> guardar registros quando a lei exigir (art. 7º, II).
        </li>
      </ul>
    ),
  },
  {
    id: 'compartilhamento',
    title: 'Com quem compartilhamos',
    body: (
      <>
        <p>
          <strong>Com as pessoas dos seus grupos.</strong> Colegas veem seu nome, sua foto, sua escala e seus plantões
          no grupo (seu e-mail e seu horário de silêncio, não). Gerentes aprovam entradas, mudanças de escala, folgas e
          extras; ao pedir para entrar num grupo, o gerente vê seu nome, sua foto e a escala que você informou. Se você
          participa de mais de um hospital, o gerente de um grupo não vê os detalhes do outro: aparece só um aviso como
          “24h seguidas” ou “pode emendar com outro plantão”.
        </p>
        <p>
          <strong>Trocas de plantão.</strong> Quando você pede ou responde a uma troca, a outra pessoa e o gerente do
          grupo veem o pedido, a sua mensagem e os plantões envolvidos. O caminho que um plantão fez entre as pessoas só
          aparece para quem passou por ele e para o gerente do grupo; os demais colegas veem apenas quem está com o
          plantão.
        </p>
        <p>
          <strong>Com empresas que fazem o app funcionar (operadores):</strong>
        </p>
        <ul>
          <li>Supabase: banco de dados e autenticação.</li>
          <li>Vercel: hospedagem do site.</li>
          <li>Google: login e, se você ativar, Google Agenda.</li>
        </ul>
        <p>
          Esses serviços podem usar servidores fora do Brasil. Nesse caso, a transferência internacional ocorre com
          garantias adequadas, como previsto no art. 33 da LGPD. Não vendemos nem alugamos dados pessoais.
        </p>
      </>
    ),
  },
];
