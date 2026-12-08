/** Os três jeitos de "Adicionar escala" (G-06): pessoal, entrar num grupo por convite ou criar um grupo. */
export type AddScheduleChoice = 'personal' | 'join' | 'create';

export interface AddScheduleOption {
  id: AddScheduleChoice;
  title: string;
  description: string;
}

export const ADD_SCHEDULE_OPTIONS: AddScheduleOption[] = [
  {
    id: 'personal',
    title: 'Escala pessoal',
    description: 'Para um lugar que não usa o Meu Plantão. Você mesmo cadastra e ajusta; só você vê.',
  },
  {
    id: 'join',
    title: 'Entrar num grupo',
    description: 'Com o código de convite que o gerente passou. O gerente aprova sua escala.',
  },
  {
    id: 'create',
    title: 'Criar um grupo',
    description: 'Para gerenciar a escala de uma equipe.',
  },
];

/** Frase que explica que as escalas convivem (aparece em "Minhas escalas" e em "Adicionar escala"). */
export const MANY_SCHEDULES_NOTE =
  'Você pode ter várias escalas ao mesmo tempo: as dos grupos que usam o Meu Plantão e escalas pessoais para lugares que não usam o app.';

export const PERSONAL_SCHEDULE_HREF = '/escala/nova?personal=new';

/** Assistente de escala para entrar num grupo com o código (sem refazer perfil e permissões). */
export const joinScheduleHref = (groupId: string, code: string) =>
  `/escala/nova?join=1&group=${encodeURIComponent(groupId)}&code=${encodeURIComponent(code)}`;

/** Depois de criar o grupo: quem também faz plantão cadastra a escala; quem só gerencia vai convidar a equipe. */
export const createdGroupHref = (groupId: string, onDuty: boolean) =>
  onDuty ? `/escala/nova?group=${encodeURIComponent(groupId)}` : '/gerente/membros';
