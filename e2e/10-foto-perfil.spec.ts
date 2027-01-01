import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { createFreshUser, type FreshUser } from './support/newUser';

/**
 * Fluxo 10 (A-30): quem não tem foto do Google coloca a sua no passo 1 (prévia antes de gravar), confere em "Mais" e
 * remove. Usa um arquivo PNG gerado na própria tela, então o corte e o JPEG rodam num navegador de verdade.
 */
let user: FreshUser;

test.beforeAll(async ({ browser }, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Fabi Foto');
});

test.afterAll(async () => {
  await user?.dispose();
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const avatar = (page: Page) => page.locator('[data-slot="avatar-picker"] [data-slot="avatar-image"]');

/** PNG 600×400 com fundo transparente. */
async function pngFile(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'green';
    context.fillRect(200, 100, 200, 200);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return { name: 'eu.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

test('colocar a foto no passo 1, ver a prévia, usar e remover em Mais', async () => {
  const { page } = user;
  await page.goto('/onboarding');
  const input = page.locator('[data-slot="avatar-picker-input"]');
  const name = page.getByLabel('Como você quer ser chamado');
  await expect(button(page, 'Colocar foto')).toBeVisible();
  await expect(button(page, 'Remover foto')).toHaveCount(0);
  // Nome digitado e ainda não salvo continua depois de trocar a foto.
  await name.fill('Fabiana');

  await input.setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('não é imagem') });
  await expect(page.getByText('Não deu para abrir essa imagem. Escolha outra foto.')).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Colocar foto').click();
  await (await chooser).setFiles(await pngFile(page));
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Seus colegas de grupo veem esta foto.')).toBeVisible();
  const preview = dialog.getByRole('img', { name: 'Como sua foto vai ficar' });
  await expect(preview).toHaveJSProperty('naturalWidth', 320);
  await expect(preview).toHaveJSProperty('naturalHeight', 320);
  await button(page, 'Usar esta foto').click();
  await expect(dialog).toHaveCount(0);

  await expect(button(page, 'Trocar foto')).toBeVisible();
  await expect(avatar(page)).toHaveAttribute('src', /\/avatars\/.+\/avatar\.jpg\?v=\d+$/);
  await expect(avatar(page)).toHaveJSProperty('naturalWidth', 320);
  await expect(name).toHaveValue('Fabiana');
  await expect(page.getByText('Confira seu nome. Está certo?')).toBeVisible();

  await page.goto('/mais');
  await expect(avatar(page)).toHaveAttribute('src', /\/avatars\/.+\/avatar\.jpg\?v=\d+$/);
  await button(page, 'Remover foto').click();
  await expect(button(page, 'Colocar foto')).toBeVisible();
  await expect(avatar(page)).toHaveAttribute('src', /^data:image\/svg/);
  await page.reload();
  await expect(button(page, 'Colocar foto')).toBeVisible();
  await expect(avatar(page)).toHaveAttribute('src', /^data:image\/svg/);

  // De novo, e apagar o usuário com o arquivo no Storage tem que continuar funcionando (limpeza do e2e).
  await page.locator('[data-slot="avatar-picker-input"]').setInputFiles(await pngFile(page));
  await button(page, 'Usar esta foto').click();
  await expect(button(page, 'Remover foto')).toBeVisible();
});
