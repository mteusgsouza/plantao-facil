import fs from 'node:fs';
import path from 'node:path';
import { AUTH_DIR, CONTEXT_FILE, type E2eContext } from './users';

const GROUP_FILE = path.join(AUTH_DIR, 'group.json');

/** Grupo criado pelo spec 01 pela interface; os specs seguintes usam o mesmo grupo. */
export interface GroupState {
  name: string;
  code: string;
}

export const readContext = (): E2eContext => JSON.parse(fs.readFileSync(CONTEXT_FILE, 'utf8')) as E2eContext;

export const saveGroup = (group: GroupState): void => fs.writeFileSync(GROUP_FILE, JSON.stringify(group));

export const readGroup = (): GroupState => {
  if (!fs.existsSync(GROUP_FILE))
    throw new Error('Grupo de teste não existe: o projeto "grupo" (01-grupo) precisa passar antes.');
  return JSON.parse(fs.readFileSync(GROUP_FILE, 'utf8')) as GroupState;
};
