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
          <code>https://www.googleapis.com/auth/calendar.app.created</code> (só se você ligar a integração com o Google
          Agenda): permite criar uma agenda separada chamada “Plantões” e criar, alterar e apagar eventos{' '}
          <strong>somente nessa agenda</strong>, que o próprio app criou. Esse escopo não dá acesso às suas outras
          agendas nem aos eventos que não são do app.
        </li>
        <li>
          <code>https://www.googleapis.com/auth/calendar.events.readonly</code> (só se você ligar a integração com o
          Google Agenda): permite ler os eventos da sua agenda principal. É só leitura. Dos eventos lemos apenas o{' '}
          <strong>título, a data, o horário e se dura o dia todo</strong>; pedimos ao Google só esses campos e{' '}
          <strong>não lemos</strong> convidados, descrição, local, links de reunião nem anexos. Lemos de um mês antes de
          hoje até quatro meses à frente.
        </li>
      </ul>
      <p>
        Os escopos de agenda são pedidos só quando você toca em “Conectar com o Google” em Preferências, nunca no login.
        Se você marcar só um deles, o app funciona só com aquela parte.
      </p>

      <h3>Como usamos</h3>
      <ul>
        <li>Nome, e-mail e foto: entrar no app e mostrar quem você é para você e para os seus grupos.</li>
        <li>
          Eventos lidos do Google Agenda: mostrar tudo junto na sua agenda pessoal dentro do app e avisar você, antes de
          aceitar uma troca ou extra, quando já existe outro compromisso no mesmo horário. Não são usados para nenhuma
          outra finalidade. Eles não podem ser editados no app: para mudar, edite no Google.
        </li>
        <li>
          Agenda “Plantões”: enviamos ao seu Google os seus plantões atuais (os da sua escala, trocas e extras que você
          aceitou; sem faltas, folgas nem plantões passados), cada um com um título curto (por exemplo “Plantão diurno ·
          nome do grupo”), o horário e um lembrete nos horários que você escolheu nas Preferências. O nome do grupo vai
          junto no título; nenhum dado de colegas é enviado.
        </li>
        <li>
          A sincronização roda quando você pede (“Sincronizar agora”), quando sua escala muda e, de tempos em tempos, a
          cada 15 minutos.
        </li>
      </ul>

      <h3>Como armazenamos e protegemos</h3>
      <p>
        Os dados ficam no banco de dados do Supabase, com acesso controlado linha a linha (RLS): cada pessoa só acessa o
        que tem permissão para ver, e os eventos do Google Agenda só podem ser lidos por você. A conexão com o app usa
        HTTPS. Se você ligar a integração, a credencial de acesso contínuo à sua agenda (o “refresh token” do Google) é
        guardada <strong>cifrada</strong>, no cofre do Supabase (Vault), apenas no servidor: nunca vai para o navegador
        nem fica numa tabela que o app consiga ler. Os eventos trazidos do Google ficam na sua agenda pessoal (tabela
        protegida por RLS, só você acessa); o vínculo entre cada plantão e o evento criado no Google fica numa tabela
        que só o servidor lê.
      </p>

      <h3>Com quem compartilhamos</h3>
      <p>
        Com ninguém além dos operadores que fazem o app funcionar (Supabase, Vercel e o próprio Google, listados na
        seção sobre compartilhamento). Os eventos do Google Agenda nunca são mostrados ao gerente nem aos colegas, e não
        deixam você “indisponível” para o grupo. Não vendemos nem alugamos dados do Google.
      </p>

      <h3>Por quanto tempo guardamos e como excluir</h3>
      <ul>
        <li>
          Ao desligar a integração em Preferências, apagamos na hora os eventos que trouxemos do Google e a credencial
          de acesso (e a revogamos no Google). O app pergunta se você quer remover também a agenda “Plantões” do seu
          Google; se você preferir mantê-la, ela continua no seu Google até você apagá-la por lá, e o app deixa de mexer
          nela.
        </li>
        <li>
          Você pode revogar o acesso do app à sua conta Google a qualquer momento em{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          ; o app percebe na próxima sincronização (em até 15 minutos), mostra um aviso de “desconectado” e apaga os
          eventos trazidos do Google Agenda e a credencial.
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
