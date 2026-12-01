import { firstName } from '@/lib/format';

export interface WizardModeInput {
  /** Entrando no grupo (onboarding). */
  join: boolean;
  /** Gerente do grupo escolhido: a escala é aplicada direto, sem pedido. */
  isManager: boolean;
  /** Já tem escala ativa no grupo. */
  hasCurrent: boolean;
}

/** Textos do assistente conforme o caso: cadastro, pedido de mudança ou mudança direta do gerente. */
export function wizardMode({ join, isManager, hasCurrent }: WizardModeInput) {
  const direct = isManager && !join;
  const title = direct
    ? 'Mudar minha escala'
    : hasCurrent && !join
      ? 'Pedir mudança de escala'
      : 'Cadastrar minha escala';
  return { direct, title, confirmLabel: direct ? 'Salvar escala' : 'Enviar pedido' };
}

export interface SavedToastInput {
  direct: boolean;
  join: boolean;
  label: string;
  groupName: string;
  managerName?: string;
}

/** Título e descrição do aviso depois de salvar/enviar a escala. */
export function savedToast({ direct, join, label, groupName, managerName }: SavedToastInput) {
  if (direct)
    return { title: `Escala ${label} salva em ${groupName}`, description: 'Seus plantões já aparecem no calendário.' };
  const who = managerName ? firstName(managerName) : 'o gerente';
  return {
    title: `Pedido enviado para ${who}`,
    description: join
      ? `Você entra no grupo quando ${who} aprovar.`
      : 'Sua escala atual continua valendo até a aprovação.',
  };
}
