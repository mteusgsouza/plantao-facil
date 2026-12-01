import {
  ArrowLeftRight,
  BellRing,
  Building2,
  CalendarDays,
  CalendarOff,
  FileSpreadsheet,
  Gauge,
  Link2,
  Smartphone,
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
    icon: Smartphone,
    title: 'Direto na tela do celular',
    text: 'Abra como qualquer aplicativo, no modo claro ou escuro.',
    tone: 'off',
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
  { title: 'Entre com sua conta Google', text: 'Sem criar senha nem preencher cadastro.' },
  { title: 'Conte como é sua escala', text: 'O app preenche seu calendário dos próximos meses.' },
  { title: 'Crie seu grupo ou aceite um convite', text: 'O gestor cria o grupo e manda o link para a equipe.' },
] as const;
