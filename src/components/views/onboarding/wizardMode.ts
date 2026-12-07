import { firstName } from '@/lib/format';

export interface WizardModeInput {
  /** Entrando no grupo (onboarding). */
  join: boolean;
  /** Gerente do grupo escolhido: a escala é aplicada direto, sem pedido. */
  isManager: boolean;
  /** Já tem escala ativa no grupo. */
  hasCurrent: boolean;
  /** Escala pessoal (P-09): salva direto, sem gerente. */
  personal?: boolean;
}

/** Textos do assistente conforme o caso: cadastro, pedido de mudança ou mudança direta do gerente. */
export function wizardMode({ join, isManager, hasCurrent, personal = false }: WizardModeInput) {
  if (personal)
    return {
      direct: true,
      title: hasCurrent ? 'Mudar minha escala' : 'Cadastrar minha escala',
      confirmLabel: 'Salvar escala',
    };
  const direct = isManager && !join;
  // Sem escala atual é sempre cadastro, inclusive para o gerente (primeiro acesso de quem criou o grupo).
  const title =
    !hasCurrent || join ? 'Cadastrar minha escala' : direct ? 'Mudar minha escala' : 'Pedir mudança de escala';
  return { direct, title, confirmLabel: direct ? 'Salvar escala' : 'Enviar pedido' };
}

export interface SavedToastInput {
  direct: boolean;
  /** Escala pessoal (P-09). */
  personal?: boolean;
  join: boolean;
  label: string;
  groupName: string;
  managerName?: string;
}

/** Título e descrição do aviso depois de salvar/enviar a escala. */
export function savedToast({ direct, personal, join, label, groupName, managerName }: SavedToastInput) {
  if (personal) return { title: `Escala ${label} salva`, description: 'Seus plantões já aparecem no calendário.' };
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
