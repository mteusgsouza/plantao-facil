import type { GroupColor } from '../types';

/** Ícones que um contato pessoal pode ter (conjunto fechado; o mapa para o lucide fica em `components/common/ContactIcon`). */
export const CONTACT_ICONS = [
  'user',
  'heart',
  'star',
  'stethoscope',
  'smile',
  'briefcase',
  'house',
  'coffee',
  'shield',
  'flower',
] as const;
export type ContactIcon = (typeof CONTACT_ICONS)[number];
/** Contato pessoal (P-09, V-08): nome livre, cor e ícone, só do dono, para registrar trocas na escala pessoal. */
export interface PersonalContact {
  id: string;
  name: string;
  color: GroupColor;
  icon: ContactIcon;
}
/** Período de férias da escala pessoal (P-09): `yyyy-MM-dd` inclusivo; `groupId` ausente = todas as escalas pessoais. */
export interface PersonalVacation {
  id: string;
  from: string;
  to: string;
  groupId?: string;
}
/** Troca registrada pela própria pessoa na escala pessoal (sem pedido nem aceite). `contactId` ausente = pessoa não informada (ou apagada). */
export interface PersonalSwap {
  id: string;
  groupId: string;
  /** Plantão que a pessoa passou adiante. */
  shiftId: string;
  contactId?: string;
  /** Plantão recebido em troca (id `rx_…`), se houve contrapartida. */
  receivedShiftId?: string;
  note?: string;
  createdAt: string;
}
