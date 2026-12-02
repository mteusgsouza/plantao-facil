import { APP_NAME, LEGAL_CONTACT_EMAIL, type LegalSection } from './legalInfo';

const GOOGLE_POLICY = 'https://developers.google.com/terms/api-services-user-data-policy';

/** Seção "Dados de usuário do Google": uma subseção por pergunta que a verificação do Google exige. */
export const PRIVACY_GOOGLE_SECTION: LegalSection = {
  id: 'dados-google',
  title: 'Dados de usuário do Google',
  body: (
    <>
      <h3>Quais dados do Google acessamos</h3>
      <p>
        O {APP_NAME} só acessa dados da sua conta Google por meio destas permissões (escopos). Pedimos o mínimo
        necessário para cada função:
      </p>
      <ul>
        <li>
          <code>openid</code>, <code>email</code> e <code>profile</code> (sempre, no login): permitem identificar você e
          receber seu nome, e-mail e foto de perfil. Não dão acesso a nenhum outro dado da sua conta.
        </li>
        <li>
          <code>calendar.app.created</code> (só se você ligar a integração com o Google Agenda): permite criar e manter
          uma agenda separada chamada “Plantões”, onde colocamos os seus plantões. Não alteramos nem apagamos eventos
          das suas outras agendas.
        </li>
        <li>
          <code>calendar.events.readonly</code> (só se você ligar a integração com o Google Agenda): permite ler os
          eventos das suas agendas (título, data, horário e local). É só leitura: não criamos, editamos nem apagamos
          esses eventos.
        </li>
      </ul>

      <h3>Como usamos</h3>
      <ul>
        <li>Nome, e-mail e foto: entrar no app e mostrar quem você é para você e para os seus grupos.</li>
        <li>
          Eventos lidos do Google Agenda: mostrar tudo junto na sua agenda pessoal dentro do app e avisar você, antes de
          aceitar uma troca ou extra, quando já existe outro compromisso no mesmo horário. Não são usados para nenhuma
          outra finalidade.
        </li>
        <li>Agenda “Plantões”: mostrar os seus plantões no Google Agenda.</li>
      </ul>

      <h3>Como armazenamos e protegemos</h3>
      <p>
        Os dados ficam no banco de dados do Supabase, com acesso controlado linha a linha (RLS): cada pessoa só acessa o
        que tem permissão para ver, e os eventos do Google Agenda só podem ser lidos por você. A conexão com o app usa
        HTTPS. Chaves secretas e, se você ligar a integração, as credenciais de acesso à sua conta Google ficam apenas
        no servidor, nunca no navegador.
      </p>

      <h3>Com quem compartilhamos</h3>
      <p>
        Com ninguém além dos operadores que fazem o app funcionar (Supabase, Vercel e o próprio Google, listados na
        seção sobre compartilhamento). Os eventos do Google Agenda nunca são mostrados ao gerente nem aos colegas, e não
        deixam você “indisponível” para o grupo. Não vendemos nem alugamos dados do Google.
      </p>

      <h3>Por quanto tempo guardamos e como excluir</h3>
      <ul>
        <li>Ao desligar a integração com o Google Agenda no app, apagamos os eventos que trouxemos de lá.</li>
        <li>
          Você pode revogar o acesso do app à sua conta Google a qualquer momento em{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          ; nesse caso também apagamos os eventos trazidos do Google Agenda.
        </li>
        <li>
          Para excluir sua conta e todos os seus dados, escreva para{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </li>
      </ul>

      <h3>Uso Limitado</h3>
      <p>
        Não vendemos dados do Google, não os usamos para publicidade e não os usamos para treinar modelos de
        inteligência artificial. Pessoas não leem esses dados, exceto com o seu consentimento, por necessidade de
        segurança ou para cumprir a lei.
      </p>
      <p>
        O uso e a transferência, para qualquer outro aplicativo, das informações recebidas das APIs do Google seguirão a
        Política de Dados de Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.
      </p>
      <p lang="en">
        Meu Plantão&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
        <a href={GOOGLE_POLICY} target="_blank" rel="noopener noreferrer">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>
    </>
  ),
};
