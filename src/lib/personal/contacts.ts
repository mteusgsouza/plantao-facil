import {
  CONTACT_ICONS,
  type ContactIcon,
  type GroupColor,
  type MockState,
  type PersonalContact,
  type Shift,
} from '../types';

/** Prefixo do "usuário" que representa um contato pessoal (P-09) quando o plantão passou adiante numa troca pessoal. */
const CONTACT_PREFIX = 'contact:';
/** Contato apagado depois da troca: a troca continua registrada, só sem nome. */
const REMOVED_CONTACT = `${CONTACT_PREFIX}removed`;

export const COLORS: GroupColor[] = ['teal', 'rose', 'violet', 'sky', 'lime', 'orange'];
export const DEFAULT_CONTACT_ICON: ContactIcon = 'user';
export const DEFAULT_CONTACT_COLOR: GroupColor = 'sky';

/** Id usado em `Shift.assignedUserId` / histórico para o contato `contactId` (ausente = contato apagado). */
export const contactUserId = (contactId?: string | null): string =>
  contactId ? `${CONTACT_PREFIX}${contactId}` : REMOVED_CONTACT;

/** O id de "usuário" é de um contato pessoal? */
export const isContactUserId = (id: string): boolean => id.startsWith(CONTACT_PREFIX);

const contactIdOf = (userId: string): string | undefined =>
  userId === REMOVED_CONTACT ? undefined : userId.slice(CONTACT_PREFIX.length);

export const toContactColor = (c: string): GroupColor => (COLORS.includes(c as GroupColor) ? (c as GroupColor) : 'sky');
export const toContactIcon = (i: string): ContactIcon =>
  (CONTACT_ICONS as readonly string[]).includes(i) ? (i as ContactIcon) : DEFAULT_CONTACT_ICON;

/** Contato (ou nada) por trás de um id de contato; undefined se não for contato ou foi apagado. */
export const contactByUserId = (state: MockState, userId: string): PersonalContact | undefined => {
  if (!isContactUserId(userId)) return undefined;
  const id = contactIdOf(userId);
  return id ? state.contacts.find((c) => c.id === id) : undefined;
};

/** Nome de quem recebeu o plantão: o contato pessoal ou a pessoa do app ("outra pessoa" se não existir). */
export function counterpartName(state: MockState, userId: string): string {
  if (isContactUserId(userId)) return contactByUserId(state, userId)?.name ?? 'outra pessoa';
  return state.users.find((u) => u.id === userId)?.name || 'outra pessoa';
}

/** O plantão está numa escala pessoal (P-09)? */
export const isPersonalShift = (state: MockState, shift: Pick<Shift, 'groupId'>): boolean =>
  !!state.groups.find((g) => g.id === shift.groupId)?.personal;
