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
          <strong>Login com e-mail e senha:</strong> seu e-mail, a senha (guardada pelo Supabase só como hash, um código
          embaralhado: nem nós conseguimos ler) e o nome que você informar. Enviamos ao seu e-mail os códigos para
          confirmar o cadastro e para criar uma senha nova.
        </li>
        <li>
          <strong>Foto de perfil (opcional):</strong> a imagem que você escolher enviar. Antes do envio, o app a corta,
          reduz e tira os dados do arquivo, como a localização. Ela fica guardada no Supabase. Colegas e gerentes dos
          seus grupos veem a foto, e quem tiver o link da imagem consegue abri-la. Você troca ou remove em Mais.
        </li>
        <li>
          <strong>Preferências do perfil e dos avisos:</strong> fuso horário, horário de silêncio e quando você quer ser
          lembrado dos plantões.
        </li>
        <li>
          <strong>Dados de escala que você ou o seu grupo informam:</strong> grupos de que participa, sua função (membro
          ou gerente), sua escala e horários, plantões, trocas, folgas, plantões extras e faltas.
        </li>
        <li>
          <strong>Escala pessoal e colegas de troca:</strong> você pode cadastrar escalas só suas, sem grupo (com nome,
          cor, horários, plantões, folgas, faltas e trocas). Ao registrar uma troca, você pode, se quiser, guardar com
          quem trocou: o nome que você digitar (livre), uma cor e um ícone. O app não lê os contatos do seu celular.
          Isso é informação sobre outra pessoa, digitada por você; informe só o nome e não inclua dados sensíveis dela.
          Só você vê a escala pessoal e esses nomes, e pode editar ou apagar quando quiser. Ninguém mais tem acesso, nem
          o gerente de um grupo em comum.
        </li>
        <li>
          <strong>Faltas e atestados:</strong> quando você (ou o gerente do seu grupo) registra uma falta ou um atestado
          num plantão, guardamos o tipo (falta ou atestado), uma observação curta opcional e a data do registro. Isso é
          <strong>dado de saúde</strong>, considerado sensível pela LGPD (art. 11).{' '}
          <strong>Não guardamos o arquivo do atestado.</strong> É usado somente para registrar a ausência no grupo e
          para os contadores do mês. Só você e os gerentes do grupo veem se foi falta ou atestado e a observação; os
          colegas veem apenas “ausente”.
        </li>
        <li>
          <strong>Agenda pessoal:</strong> os compromissos que você cadastra no app e, se você ligar a integração, os
          eventos trazidos do seu Google Agenda (só título, data, horário e se dura o dia todo). Os compromissos que
          você cadastra ficam guardados na sua conta, no nosso servidor. Só você vê. Ninguém mais tem acesso, nem o
          gerente, e eles não deixam você “indisponível” para o grupo. Servem para mostrar tudo junto no seu calendário
          e para avisar você, antes de aceitar uma troca ou extra, que já tem outro compromisso no mesmo horário.
        </li>
        <li>
          <strong>Notificações:</strong> o histórico dos avisos que o app gera para você (título, texto curto, horário e
          se você já leu) e, se você ativar o aviso no aparelho, a inscrição de push: o endereço técnico (endpoint) e as
          chaves públicas fornecidos pelo seu navegador. Veja a seção “Notificações e avisos no aparelho”.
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
          <strong>
            Entrar, manter sua conta e organizar plantões, trocas, folgas e extras (inclusive a escala pessoal e os
            colegas de troca):
          </strong>{' '}
          execução do contrato de uso do app (art. 7º, V).
        </li>
        <li>
          <strong>Segurança, prevenção a abusos e melhoria do serviço:</strong> legítimo interesse (art. 7º, IX), sempre
          com o mínimo de dados.
        </li>
        <li>
          <strong>Foto enviada, notificações push e integração com o Google Agenda:</strong> seu consentimento (art. 7º,
          I), que você pode retirar a qualquer momento.
        </li>
        <li>
          <strong>Faltas e atestados (dado de saúde):</strong> uso restrito a registrar a ausência no grupo e a contá-la
          nos relatórios, com base no seu consentimento específico ao informar o atestado (ou na decisão do gerente que
          o registra) e, quando necessário, no exercício regular de direitos e na tutela da saúde (art. 11).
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
          <strong>Escala pessoal.</strong> Não é compartilhada: colegas e gerentes não a veem. Se ela coincidir com um
          plantão de um grupo seu, o app impede aceitar a troca ou o extra no grupo, sem informar o motivo ao gerente ou
          ao colega.
        </p>
        <p>
          <strong>Plantões extras.</strong> Quando o gerente abre um extra, os colegas do grupo veem o dia, o turno, as
          vagas e quem aceitou; quem foi convidado e quem recusou só o gerente e a própria pessoa veem. Quando você se
          oferece para um extra, só você e os gerentes do grupo veem a oferta.
        </p>
        <p>
          <strong>Trocas de plantão.</strong> Quando você pede ou responde a uma troca, a outra pessoa e o gerente do
          grupo veem o pedido, a sua mensagem e os plantões envolvidos. O caminho que um plantão fez entre as pessoas só
          aparece para quem passou por ele e para o gerente do grupo; os demais colegas veem apenas quem está com o
          plantão.
        </p>
        <p>
          <strong>Faltas, atestados e pedidos de folga.</strong> Só você e os gerentes do grupo veem se um plantão teve
          falta ou atestado, a observação e os seus pedidos de folga (com o motivo e a resposta do gerente). Os demais
          colegas veem o plantão como “ausente” (ou “folga”, quando o gerente aprova), sem o motivo e sem saber se foi
          falta ou atestado. Um gerente de outro grupo seu não vê nada disso.
        </p>
        <p>
          <strong>Com empresas que fazem o app funcionar (operadores):</strong>
        </p>
        <ul>
          <li>Supabase: banco de dados e autenticação.</li>
          <li>Vercel: hospedagem do site.</li>
          <li>Google: login (se você escolher entrar com o Google) e, se você ativar, Google Agenda.</li>
          <li>Resend: envio dos e-mails com os códigos de confirmação e de nova senha.</li>
          <li>
            Serviço de push do seu navegador (Google, Apple ou Mozilla, conforme o navegador), só se você ativar os
            avisos no aparelho: ele entrega o aviso ao seu aparelho.
          </li>
        </ul>
        <p>
          Esses serviços podem usar servidores fora do Brasil. Nesse caso, a transferência internacional ocorre com
          garantias adequadas, como previsto no art. 33 da LGPD. Não vendemos nem alugamos dados pessoais.
        </p>
      </>
    ),
  },
];
