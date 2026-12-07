import { test as base, expect, type Page } from '@playwright/test';
import { PEOPLE, storageStatePath, type PersonKey } from './users';

/** Abre uma página já logada como a pessoa (sessão injetada no storageState). Vários perfis podem ficar abertos juntos. */
type AsPerson = (key: PersonKey) => Promise<Page>;

const HIDE_DEV_OVERLAY = `
  const style = document.createElement('style');
  style.textContent = 'nextjs-portal { display: none !important; }';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style));
`;

export const test = base.extend<{ as: AsPerson }>({
  as: async ({ browser }, provide, testInfo) => {
    const opened: Page[] = [];
    await provide(async (key) => {
      const context = await browser.newContext({ ...testInfo.project.use, storageState: storageStatePath(key) });
      await context.addInitScript(HIDE_DEV_OVERLAY);
      const page = await context.newPage();
      opened.push(page);
      return page;
    });
    await Promise.all(opened.map((p) => p.context().close()));
  },
});

export { expect, PEOPLE };
