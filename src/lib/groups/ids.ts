import { CURRENT_USER_ID } from '../mock/emptyState';

/** uuid do Auth → id usado no estado do mock (o usuário logado vira `u1`). */
export const toLocalUserId = (id: string, authUserId: string): string => (id === authUserId ? CURRENT_USER_ID : id);

/** id do estado do mock → uuid remoto (`u1` vira o uuid do usuário logado). */
export const toRemoteUserId = (id: string, authUserId: string): string => (id === CURRENT_USER_ID ? authUserId : id);
