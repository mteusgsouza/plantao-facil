import Link from 'next/link';
import { APP_NAME, LEGAL_CONTACT_EMAIL, PRIVACY_PATH, type LegalSection } from './legalInfo';

/** Seções dos Termos de Uso. */
export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'aceitacao',
    title: 'Aceitação',
    body: (
      <p>
        Ao entrar no {APP_NAME}, com o Google ou com e-mail e senha, você declara que leu e concorda com estes termos e
        com a <Link href={PRIVACY_PATH}>Política de Privacidade</Link>. Se não concordar, não use o app.
      </p>
    ),
  },
  {
    id: 'servico',
    title: 'O que é o serviço',
    body: (
      <p>
        O {APP_NAME} ajuda equipes de saúde a organizar escalas de plantão, trocas, folgas, plantões extras e a lotação
        entre colegas. O uso é gratuito. O app está em desenvolvimento (beta), então recursos podem mudar, ser
        acrescentados ou removidos.
      </p>
    ),
  },
  {
    id: 'conta',
    title: 'Sua conta',
    body: (
      <ul>
        <li>O login é feito com sua conta Google ou com e-mail e senha.</li>
        <li>Você precisa ter 18 anos ou mais.</li>
        <li>
          Você é responsável pelos dados que insere e por manter seu acesso seguro: a conta Google ou a senha. Não
          compartilhe a senha nem os códigos recebidos por e-mail. Avise-nos se suspeitar de uso indevido.
        </li>
      </ul>
    ),
  },
  {
    id: 'grupos',
    title: 'Grupos e gerentes',
    body: (
      <>
        <p>
          O gerente do grupo aprova entradas, mudanças de escala, folgas e extras. O app é uma ferramenta de apoio: ele
          não substitui a escala oficial nem as regras do hospital ou do empregador.
        </p>
        <p>Confirme sempre trocas e plantões com a instituição.</p>
      </>
    ),
  },
  {
    id: 'uso-aceitavel',
    title: 'Uso aceitável',
    body: (
      <>
        <p>Não é permitido:</p>
        <ul>
          <li>inserir dados falsos ou enganosos;</li>
          <li>inserir dados de terceiros sem autorização;</li>
          <li>usar o app para assediar, prejudicar ou expor outras pessoas;</li>
          <li>
            tentar burlar o controle de acesso, acessar dados de quem não é do seu grupo ou sobrecarregar o serviço.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'conteudo',
    title: 'Seu conteúdo e sua privacidade',
    body: (
      <>
        <p>
          Os dados que você insere continuam sendo seus. Você nos autoriza a tratá-los apenas para fazer o app
          funcionar, como descrito na <Link href={PRIVACY_PATH}>Política de Privacidade</Link>.
        </p>
        <p>
          Você pode cadastrar escalas pessoais, sem grupo, e guardar contatos pessoais para registrar trocas. Só você vê
          essas informações. Os contatos são dados de terceiros que você digita: informe apenas o nome (ou um apelido) e
          não inclua dados sensíveis ou pessoais além disso; você é responsável por esse conteúdo e pode editá-lo ou
          apagá-lo quando quiser. Trocas pessoais são um registro seu: não dependem de aceite e não substituem a
          confirmação da instituição. Uma escala pessoal que coincide com um plantão de grupo seu impede aceitar trocas
          e extras nesse horário.
        </p>
        <p>
          Sua agenda pessoal, incluindo os eventos trazidos do Google Agenda se você ligar a integração, é visível só
          para você, e eventos trazidos do Google não se editam no app. A integração com o Google Agenda é opcional, só
          de leitura (o app nunca escreve nem apaga nada no seu Google) e você a desliga quando quiser. O aviso de
          compromisso no mesmo horário de um plantão é uma ajuda: ele não impede nada, e aceitar ou não uma troca ou
          extra é sempre decisão sua.
        </p>
      </>
    ),
  },
  {
    id: 'disponibilidade',
    title: 'Disponibilidade e mudanças',
    body: (
      <p>
        O app é oferecido “como está”, sem garantia de funcionamento contínuo. Notificações podem atrasar ou falhar. Por
        isso, não dependa só do app para comparecer a um plantão.
      </p>
    ),
  },
  {
    id: 'responsabilidade',
    title: 'Limitação de responsabilidade',
    body: (
      <p>
        Dentro dos limites da lei brasileira, não nos responsabilizamos por perdas decorrentes de erros de escala,
        trocas não confirmadas pela instituição, indisponibilidade do serviço ou uso indevido por terceiros. Nada aqui
        afasta direitos que a lei garante a você, inclusive os do Código de Defesa do Consumidor, quando aplicável.
      </p>
    ),
  },
  {
    id: 'encerramento',
    title: 'Encerramento',
    body: (
      <p>
        Você pode parar de usar o app quando quiser e pedir a exclusão dos seus dados pelo e-mail de contato. Podemos
        suspender ou encerrar contas que violem estes termos.
      </p>
    ),
  },
  {
    id: 'alteracoes',
    title: 'Alterações dos termos',
    body: (
      <p>
        Podemos atualizar estes termos. A data da última atualização fica no topo; continuar usando o app depois da
        mudança significa que você concorda com a nova versão.
      </p>
    ),
  },
  {
    id: 'lei',
    title: 'Lei aplicável e foro',
    body: <p>Estes termos seguem as leis do Brasil. Quando você for consumidor, o foro é o do seu domicílio.</p>,
  },
  {
    id: 'contato',
    title: 'Contato',
    body: (
      <p>
        Dúvidas sobre estes termos: <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
      </p>
    ),
  },
];
