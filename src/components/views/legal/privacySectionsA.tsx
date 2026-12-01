import { APP_NAME, LEGAL_CONTACT_EMAIL, type LegalSection } from './legalInfo';

const GOOGLE_POLICY = 'https://developers.google.com/terms/api-services-user-data-policy';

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
          eventos trazidos do seu Google Agenda (título, data, horário e local). Só você vê. Ninguém mais tem acesso,
          nem o gerente, e eles não deixam você “indisponível” para o grupo. Servem para mostrar tudo junto no seu
          calendário e para avisar você, antes de aceitar uma troca ou extra, que já tem outro compromisso no mesmo
          horário.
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
  {
    id: 'dados-google',
    title: 'Dados de usuário do Google',
    body: (
      <>
        <p>
          <strong>Permissões (escopos) usadas hoje:</strong> <code>openid</code>, <code>email</code> e{' '}
          <code>profile</code>, só para identificar você e preencher seu nome, e-mail e foto.
        </p>
        <p>
          <strong>Permissões pedidas só se você ativar a integração com o Google Agenda:</strong>
        </p>
        <ul>
          <li>
            <code>calendar.app.created</code>: criar e manter uma agenda separada chamada “Plantões”, onde colocamos os
            seus plantões. Não alteramos nem apagamos eventos das suas outras agendas.
          </li>
          <li>
            <code>calendar.events.readonly</code>: ler os eventos das suas agendas (título, data, horário e local) para
            mostrá-los na sua agenda pessoal dentro do app e avisar sobre horários que coincidem com plantões. É só
            leitura: não criamos, editamos nem apagamos esses eventos.
          </li>
        </ul>
        <p>
          Esses eventos ficam visíveis apenas para você. Eles não são mostrados ao gerente nem aos colegas, e não são
          usados para nenhuma outra finalidade. Essas permissões só são pedidas quando você liga a integração. Ao
          desligá-la, apagamos os eventos trazidos do Google Agenda.
        </p>
        <p>
          Não vendemos dados do Google, não os usamos para publicidade e não os usamos para treinar modelos de
          inteligência artificial. Pessoas não leem esses dados, exceto com o seu consentimento, por necessidade de
          segurança ou para cumprir a lei.
        </p>
        <p>
          O uso e a transferência, para qualquer outro aplicativo, das informações recebidas das APIs do Google seguirão
          a Política de Dados de Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.
        </p>
        <p lang="en">
          Meu Plantão&apos;s use and transfer to any other app of information received from Google APIs will adhere to
          the{' '}
          <a href={GOOGLE_POLICY} target="_blank" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
      </>
    ),
  },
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
          <strong>Com as pessoas dos seus grupos.</strong> Colegas veem seus plantões no grupo. Gerentes aprovam
          entradas, mudanças de escala, folgas e extras. Se você participa de mais de um hospital, o gerente de um grupo
          não vê os detalhes do outro: aparece só um aviso como “24h seguidas” ou “pode emendar com outro plantão”.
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
