import { test, expect } from '@playwright/test';
import { spDay } from './support/dates';
import { createFreshUser, type FreshUser } from './support/newUser';

/** Dia da troca: o dia livre seguinte ao plantão de amanhã; se já for outro mês, hoje (a troca é no mesmo mês). */
const swapDay = () => (spDay(2).slice(0, 7) === spDay(1).slice(0, 7) ? spDay(2) : spDay(0));
/** Nome do botão do dia no mês (ex.: "9 de dezembro"). */
const spDayName = (n: number) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' }).format(
    new Date(Date.now() + n * 86_400_000),
  );

/**
 * Fluxo 6: escala individual (sem grupo, P-09). Usuário novo escolhe "Só minha escala", cadastra um 12x36, vê os
 * plantões na agenda, registra troca com um contato pessoal, marca folga, férias e extra pelo painel do dia, não vê telas
 * de pedido, e a tela do grupo não mostra a escala pessoal.
 */
let user: FreshUser | undefined;
test.afterEach(async () => {
  await user?.dispose();
  user = undefined;
});

test('usuário sem grupo cadastra escala pessoal, registra troca e folga', async ({ browser }, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Davi Solo');
  const page = user.page;
  const next = () => page.getByRole('button', { name: 'Continuar', exact: true }).click();
  // Espera o detalhe abrir: a lista do calendário também tem "Registrar troca" e some só depois da navegação.
  const detail = page.getByRole('heading', { name: 'Detalhe do plantão' });

  // Onboarding: só a escala pessoal.
  await page.goto('/onboarding');
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
  await page.getByRole('radio', { name: /Só minha escala/ }).click();
  await next();
  await next(); // permissões
  await page.getByRole('button', { name: 'Cadastrar minha escala' }).click();
  await expect(page).toHaveURL(/\/escala\/nova\?from=onboarding&personal=new/);

  // Assistente: nome, 12x36, turno, dia de início, revisão.
  await page.getByLabel('Nome da escala').fill('Hospital e2e');
  await next();
  await page.getByRole('radio', { name: /12x36/ }).click();
  await next();
  await page.getByRole('radio', { name: /Diurno/ }).click();
  await next();
  await page.getByRole('radio', { name: /Amanhã/ }).click();
  await next();
  await page.getByRole('button', { name: 'Salvar escala' }).click();

  // Agenda com os plantões.
  await expect(page).toHaveURL(/\/calendario/);
  await page.getByRole('radio', { name: 'Lista' }).click();
  const shifts = page.locator('a[href^="/plantao/"]');
  await expect(shifts.first()).toBeVisible();
  await shifts.first().click();
  await expect(detail).toBeVisible();

  // Registrar troca com contato novo (sem contatos, o botão é "Cadastrar contato").
  await page.getByRole('button', { name: 'Registrar troca' }).click();
  const swap = page.getByRole('dialog', { name: 'Registrar troca' });
  await swap.getByRole('button', { name: 'Cadastrar contato' }).click();
  const contact = page.getByRole('dialog', { name: 'Novo contato' });
  await contact.getByLabel('Nome').fill('Marina Troca');
  await contact.getByRole('radiogroup', { name: 'Cor do contato' }).getByRole('radio').nth(1).click();
  await contact.getByRole('radiogroup', { name: 'Ícone' }).getByRole('radio').nth(1).click();
  await contact.getByRole('button', { name: 'Salvar contato' }).click();
  await swap.getByLabel('Dia da troca').fill(swapDay());
  await swap.getByRole('button', { name: 'Registrar troca' }).click();
  await expect(page.getByText('Você trocou este plantão com Marina Troca')).toBeVisible();

  // Desfazer a troca.
  await page.getByRole('button', { name: 'Desfazer troca' }).click();
  await page.getByRole('dialog', { name: 'Desfazer troca?' }).getByRole('button', { name: 'Desfazer troca' }).click();
  await expect(page.getByText('Você trocou este plantão com')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Registrar troca' })).toBeVisible();

  // Folga em outro plantão.
  await page.goto('/calendario');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.locator('a[href^="/plantao/"]').nth(1).click();
  await expect(detail).toBeVisible();
  await page.getByRole('button', { name: 'Marcar folga' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer folga' })).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer folga' }).click();
  await expect(page.getByRole('button', { name: 'Marcar folga' })).toBeVisible();

  // Pedidos: sem grupo de equipe não há tela de pedir; "Marcar férias" marca e desfaz folga num período.
  await page.goto('/pedidos/folga/nova');
  await expect(page.getByText('Pedidos são para quem está num grupo')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar férias' }).click();
  const vacation = page.getByRole('dialog', { name: 'Marcar férias' });
  await vacation.getByLabel('Último dia').fill(spDay(10));
  await vacation.getByRole('button', { name: /Marcar \d+ dias de férias/ }).click();
  await expect(page.getByText('Férias marcadas')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar férias' }).click();
  await vacation.getByLabel('Último dia').fill(spDay(10));
  await vacation.getByRole('button', { name: /Desfazer \d+ folgas? do período/ }).click();
  await expect(page.getByText('Férias desfeitas')).toBeVisible();

  // Painel do dia: ações do plantão pessoal e "Marcar extra" num dia livre; o extra sai com "Tirar extra".
  await page.goto('/calendario');
  await page.getByRole('button', { name: spDayName(1), exact: true }).click();
  await expect(page.getByRole('button', { name: 'Registrar troca' })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar extra' }).click();
  const extra = page.getByRole('dialog', { name: 'Marcar extra' });
  await extra.getByLabel('Dia').fill(spDay(2));
  await extra.getByRole('button', { name: 'Marcar extra' }).click();
  await expect(page.getByText('Extra marcado')).toBeVisible();
  await page.goto('/calendario');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.locator('a[href^="/plantao/rx_"]').first().click();
  await expect(detail).toBeVisible();
  await page.getByRole('button', { name: 'Tirar extra' }).click();
  await page.getByRole('dialog', { name: 'Tirar este extra?' }).getByRole('button', { name: 'Tirar extra' }).click();
  await expect(page.getByText('Extra tirado')).toBeVisible();

  // Grupo: sem a escala pessoal, sem rolagem horizontal.
  await page.goto('/grupo');
  await expect(page.getByText('Você não participa de nenhum grupo')).toBeVisible();
  await expect(page.getByRole('main').getByText('Adicionar escala')).toBeVisible();
  await expect(page.getByText('Hospital e2e')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
