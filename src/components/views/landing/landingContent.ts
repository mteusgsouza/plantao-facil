import {
  ArrowLeftRight,
  BellRing,
  Building2,
  CalendarDays,
  CalendarOff,
  FileSpreadsheet,
  Gauge,
  Link2,
  User,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { Tone } from '@/lib/ui/colors';

export interface LandingItem {
  icon: LucideIcon;
  title: string;
  text: string;
  tone: Tone;
}

export const SIGN_IN_PATH = '/login';

export const NAV_LINKS = [
  { id: 'funcionalidades', label: 'Funcionalidades' },
  { id: 'gestor', label: 'Para o gestor' },
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'agenda', label: 'Sua agenda' },
] as const;

export const FEATURES: LandingItem[] = [
  {
    icon: CalendarDays,
    title: 'Sua escala no calendário',
    text: 'Conte como você trabalha (12x36, 24x72 ou dias fixos) e o app preenche os próximos meses sozinho.',
    tone: 'day',
  },
  {
    icon: ArrowLeftRight,
    title: 'Troque plantão com colegas',
    text: 'Escolha o plantão e o colega. O app mostra só os dias em que vocês dois estão livres. Ele aceita e pronto.',
    tone: 'night',
  },
  {
    icon: CalendarOff,
    title: 'Peça folga ou pegue um extra',
    text: 'Tudo pelo app, sem precisar ligar nem mandar mensagem para ninguém.',
    tone: 'extra',
  },
  {
    icon: Building2,
    title: 'Trabalha em mais de um hospital?',
    text: 'Veja tudo num calendário só. O app avisa quando dois plantões batem de horário ou ficam colados um no outro.',
    tone: 'swapped',
  },
  {
    icon: BellRing,
    title: 'Lembretes que respeitam seu sono',
    text: 'Lembramos você do plantão na hora certa, e nada de aviso enquanto você dorme ou descansa depois do noturno.',
    tone: 'warn',
  },
  {
    icon: User,
    title: 'Sua equipe ainda não usa o app?',
    text: 'Use sozinho: cadastre suas escalas, anote folgas e trocas, e entre num grupo quando a equipe chegar.',
    tone: 'personal',
  },
];

export const MANAGER_BENEFITS: LandingItem[] = [
  {
    icon: Gauge,
    title: 'Veja na hora se falta gente',
    text: 'Saiba quantas pessoas estão em cada plantão e receba um alerta quando alguém faltar.',
    tone: 'ok',
  },
  {
    icon: UserCheck,
    title: 'Aprove pedidos com um toque',
    text: 'Folgas, gente nova no grupo e mudanças de escala. Antes de liberar uma folga, você vê se o plantão vai ficar desfalcado.',
    tone: 'night',
  },
  {
    icon: ArrowLeftRight,
    title: 'Trocas sem passar por você',
    text: 'A equipe combina as trocas entre si pelo app, e a escala se atualiza sozinha.',
    tone: 'swapped',
  },
  {
    icon: UserPlus,
    title: 'Cubra faltas sem correria',
    text: 'Precisa de alguém a mais? O app chama só quem está de folga e pode ir. Nada de ligar um por um.',
    tone: 'extra',
  },
  {
    icon: FileSpreadsheet,
    title: 'Baixe tudo em planilha',
    text: 'Veja quantos plantões, extras e folgas cada pessoa fez e baixe em planilha para abrir no Excel.',
    tone: 'day',
  },
  {
    icon: Link2,
    title: 'Equipe entra por um link',
    text: 'Mande o convite pelo WhatsApp e cada pessoa cadastra a própria escala. Você não precisa digitar nada.',
    tone: 'off',
  },
];

export const STEPS = [
  { title: 'Crie sua conta', text: 'Entre com o Google, sem criar senha, ou com e-mail e senha.' },
  { title: 'Conte como é sua escala', text: 'O app preenche seu calendário dos próximos meses.' },
  {
    title: 'Crie seu grupo, aceite um convite ou use sozinho',
    text: 'O gestor cria o grupo e manda o link para a equipe. Sem grupo, a escala é só sua, e dá para ter várias ao mesmo tempo.',
  },
] as const;
