import { test, expect, type Page } from '@playwright/test';
import { spDay } from './support/dates';
import { createFreshUser, type FreshUser } from './support/newUser';
import { createPersonalSchedule } from './support/personalSchedule';
import { adminClient, signedClient } from './support/session';

/** Dia de pagar a troca: o dia livre seguinte ao plantão de amanhã; se já for outro mês, hoje (a troca é no mesmo mês). */
const freeOffset = () => (spDay(2).slice(0, 7) === spDay(1).slice(0, 7) ? 2 : 0);
const swapDay = () => spDay(freeOffset());
const PAY_DAY = 'Em que dia você vai pagar este plantão?';
/** Nome do botão do dia no mês (ex.: "9 de dezembro"). */
const spDayName = (n: number) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' }).format(
    new Date(Date.now() + n * 86_400_000),
  );

/** Engano comum (L-08): digitar dias (5x2) onde são horas. O app avisa, trava o "Continuar" e leva ao tipo certo. */
async function daysTypedAsHours(page: Page) {
  await page.getByRole('radio', { name: /Outra escala/ }).click();
  await page.getByLabel('Horas de plantão').fill('5');
  await page.getByLabel('Horas de folga').fill('2');
  await expect(page.getByText(/Aqui são horas, não dias/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Usar dias da semana' }).click();
  await expect(page.getByRole('radio', { name: /Dias fixos da semana/ })).toBeChecked();
}

/** Engano comum (L-08): Noturno com 06:30 no lugar de 18:30. Um toque conserta. */
async function nightTypedAsMorning(page: Page) {
  await page.getByRole('radio', { name: /Noturno/ }).click();
  await page.getByLabel('Começa às').fill('06:30');
  await page.getByRole('button', { name: 'Usar 18h30' }).click();
  await expect(page.getByLabel('Começa às')).toHaveValue('18:30');
}

/**
 * Fluxo 6: escala individual (sem grupo, P-09). Usuário novo escolhe "Só minha escala", cadastra um 12x36, vê os
 * plantões na agenda, registra troca com um colega, marca folga, férias e extra pelo painel do dia, não vê telas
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
  // Espera o detalhe abrir: a lista do calendário também tem "Trocar plantão" e some só depois da navegação.
  const detail = page.getByRole('heading', { name: 'Detalhe do plantão' });

  // Onboarding: só a escala pessoal.
  await page.goto('/onboarding');
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
  await page.getByRole('radio', { name: /Só minha escala/ }).click();
  await next();
  await next(); // permissões
  await page.getByRole('button', { name: 'Cadastrar minha escala' }).click();
  await expect(page).toHaveURL(/\/escala\/nova\?from=onboarding&personal=new/);

  // Assistente: nome, 12x36, turno, dia de início, revisão. No caminho, os enganos comuns (L-08).
  await page.getByLabel('Nome da escala').fill('Hospital e2e');
  await next();
  await daysTypedAsHours(page);
  await page.getByRole('radio', { name: /12x36/ }).click();
  await next();
  await nightTypedAsMorning(page);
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

  // Registrar troca adicionando um colega (opcional).
  await page.getByRole('button', { name: 'Trocar plantão' }).click();
  const swap = page.getByRole('dialog', { name: 'Trocar plantão' });
  await swap.getByRole('button', { name: /Com quem foi/ }).click();
  await swap.getByRole('button', { name: 'Adicionar colega' }).click();
  const contact = page.getByRole('dialog', { name: 'Adicionar colega' });
  await contact.getByLabel('Nome').fill('Marina Troca');
  await contact.getByRole('radiogroup', { name: 'Cor do colega' }).getByRole('radio').nth(1).click();
  await contact.getByRole('radiogroup', { name: 'Ícone' }).getByRole('radio').nth(1).click();
  await contact.getByRole('button', { name: 'Salvar colega' }).click();
  await swap.getByLabel(PAY_DAY).fill(swapDay());
  await swap.getByRole('button', { name: 'Registrar troca' }).click();
  await expect(page.getByText('Você trocou este plantão com Marina Troca')).toBeVisible();

  // Desfazer a troca.
  await page.getByRole('button', { name: 'Desfazer troca' }).click();
  await page.getByRole('dialog', { name: 'Desfazer troca?' }).getByRole('button', { name: 'Desfazer troca' }).click();
  await expect(page.getByText('Você trocou este plantão com')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Trocar plantão' })).toBeVisible();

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
  await expect(page.getByRole('button', { name: 'Trocar plantão' })).toBeVisible();

  // Sem dizer com quem: o dia do plantão mostra só "Plantão trocado" e desfaz a troca ali mesmo.
  await page.getByRole('button', { name: 'Trocar plantão' }).click();
  await swap.getByLabel(PAY_DAY).fill(swapDay());
  await swap.getByRole('button', { name: 'Registrar troca' }).click();
  const given = page.locator('[data-slot="day-panel-given"]');
  await expect(given.getByText('Plantão trocado')).toBeVisible();
  await expect(given).not.toContainText('Marina');
  await given.getByRole('button', { name: 'Desfazer troca' }).click();
  await page.getByRole('dialog', { name: 'Desfazer troca?' }).getByRole('button', { name: 'Desfazer troca' }).click();
  await expect(given).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Trocar plantão' })).toBeVisible();

  // As outras ações do plantão ficam em "Mais"; as do dia, em "Adicionar".
  await page.getByRole('button', { name: 'Mais', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Marcar folga' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Marcar falta / atestado' }).click();

  // Plantão que ainda não começou: "Falta" travada com o motivo; atestado vale, e corrigir abre com o que foi salvo.
  const absence = page.getByRole('dialog', { name: 'Marcar falta ou atestado' });
  await expect(absence.getByText('Só você vê este registro.')).toBeVisible();
  const missed = absence.getByRole('radio', { name: /Falta.*depois que o plantão começa/ });
  await expect(missed).toBeDisabled();
  await expect(absence.getByRole('radio', { name: 'Atestado' })).toBeChecked();
  await absence.getByLabel('Observação (opcional)').fill('consulta');
  await absence.getByRole('button', { name: 'Marcar atestado' }).click();
  await page.getByRole('button', { name: 'Alterar falta / atestado' }).click();
  const editAbsence = page.getByRole('dialog', { name: 'Alterar falta ou atestado' });
  await expect(editAbsence.getByRole('radio', { name: 'Atestado' })).toBeChecked();
  await expect(editAbsence.getByLabel('Observação (opcional)')).toHaveValue('consulta');
  await editAbsence.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Mais', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Remover registro' }).click();
  await expect(page.getByRole('button', { name: 'Trocar plantão' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Marcar extra' }).click();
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

test('troca pelos dois caminhos: do dia de plantão e trazendo para um dia livre', async ({ browser }, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Kika Dupla');
  const { page, id, email } = user;
  await adminClient().from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', id);
  // Começam pouco antes das 07h/19h: a das 06h30 é diurna e a das 18h30 é noturna (P-01).
  await createPersonalSchedule(email, { name: 'Clínica Dia', color: 'teal', startTime: '06:30' });
  await createPersonalSchedule(email, { name: 'Hospital Noite', color: 'violet', startTime: '18:30' });
  const client = await signedClient(email);
  await client.from('personal_contacts').insert({ name: 'Bia', color: 'rose', icon: 'user' });

  const openDay = (n: number) => page.getByRole('button', { name: spDayName(n), exact: true }).click();
  const shiftOf = (name: string) => page.locator('[data-slot="day-panel-personal"]').filter({ hasText: name });
  const given = page.locator('[data-slot="day-panel-given"]');
  const confirmUndo = () =>
    page.getByRole('dialog', { name: 'Desfazer troca?' }).getByRole('button', { name: 'Desfazer troca' }).click();

  await page.goto('/calendario');
  await openDay(1);
  await expect(shiftOf('Clínica Dia').locator('[data-period="day"]').first()).toBeVisible();
  await expect(shiftOf('Hospital Noite').locator('[data-period="night"]').first()).toBeVisible();

  // No dia de plantão: troca aquele plantão e diz em que dia paga, com o mesmo horário já preenchido.
  // Com dois plantões no dia, o botão diz qual: ninguém troca o plantão errado sem perceber.
  await expect(shiftOf('Hospital Noite').getByRole('button', { name: 'Trocar Hospital Noite' })).toBeVisible();
  await shiftOf('Clínica Dia').getByRole('button', { name: 'Trocar Clínica Dia' }).click();
  const swap = page.getByRole('dialog', { name: 'Trocar plantão' });
  await expect(swap.getByText('Escolha o dia em que você vai pagar o plantão.')).toBeVisible();
  await swap.getByLabel(PAY_DAY).fill(swapDay());
  await swap.getByRole('button', { name: /Com quem foi/ }).click();
  await swap.getByRole('radio', { name: 'Bia' }).click();
  // "Vai ficar assim": o lugar de cada plantão, o que sai, o que continua e o dia de pagar.
  const outcome = page.locator('[data-slot="swap-outcome"]');
  const line = (role: string) => outcome.locator(`[data-role="${role}"]`);
  await expect(line('given')).toContainText(/Clínica Dia · 06h30–18h30.*Você não vai: Bia faz/);
  await expect(line('stays')).toContainText(/Hospital Noite · 18h30–06h30.*continua igual/);
  await expect(line('payback')).toContainText(/Clínica Dia · 06h30–18h30.*pagando a troca/);

  // Pagar em outro turno avisa e volta ao horário certo num toque.
  await swap.getByRole('button', { name: 'Mudar horário' }).click();
  await swap.getByRole('radio', { name: 'Noturno' }).click();
  await expect(swap.getByText(/é de dia, e você marcou para pagar à noite/)).toBeVisible();
  await swap.getByRole('button', { name: 'Usar 06h30–18h30' }).click();
  await expect(swap.locator('[data-slot="fix-hint"]')).toHaveCount(0);
  await swap.getByRole('button', { name: 'Registrar troca' }).click();

  // A mensagem repete o resultado e desfaz na hora; depois, registra de novo.
  await expect(page.getByText(/Clínica Dia de .*: Bia faz\. Você paga em/)).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(page.getByText('Troca desfeita')).toBeVisible();
  await expect(given).toHaveCount(0);
  await shiftOf('Clínica Dia').getByRole('button', { name: 'Trocar Clínica Dia' }).click();
  await swap.getByLabel(PAY_DAY).fill(swapDay());
  await swap.getByRole('button', { name: /Com quem foi/ }).click();
  await swap.getByRole('radio', { name: 'Bia' }).click();
  await swap.getByRole('button', { name: 'Registrar troca' }).click();
  await expect(given).toContainText('Trocado com Bia');
  await expect(given).toContainText(/Você paga em .*\d{2}\/\d{2}$|Você paga em .*\d{2}\/\d{2}Desfazer/);
  await expect(shiftOf('Hospital Noite')).toBeVisible();
  await given.getByRole('button', { name: 'Desfazer troca' }).click();
  await confirmUndo();
  await expect(given).toHaveCount(0);

  // No dia livre: escolhe qual plantão trazer para ele (recarrega porque o painel do dia cobre o calendário no celular).
  await page.goto('/calendario');
  await openDay(freeOffset());
  await page.getByRole('button', { name: 'Trazer um plantão para este dia' }).click();
  const bring = page.getByRole('dialog', { name: /^Trazer plantão para/ });
  await bring
    .getByRole('radio', { name: /Hospital Noite/ })
    .first()
    .click();
  await bring.getByRole('button', { name: /Com quem foi/ }).click();
  await bring.getByRole('radio', { name: 'Bia' }).click();
  await expect(bring.getByLabel(PAY_DAY)).toHaveCount(0);
  await expect(line('payback')).toContainText(/Hospital Noite · 18h30–06h30/);
  await bring.getByRole('button', { name: 'Registrar troca' }).click();
  await expect(shiftOf('Hospital Noite')).toContainText('Trocado com Bia');
  await expect(shiftOf('Hospital Noite')).toContainText(/Você paga aqui o plantão de/);
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Marcar extra' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Trazer um plantão para este dia' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  // Remover escala: parar de trabalhar tira só os próximos plantões; apagar tudo some com ela.
  await page.goto('/escala');
  const card = page.locator('[data-slot="personal-schedule-card"]').filter({ hasText: 'Clínica Dia' });
  const remove = page.getByRole('dialog', { name: 'Remover Clínica Dia?' });
  await card.getByRole('button', { name: 'Remover escala' }).click();
  await expect(remove.getByRole('radio', { name: /Não trabalho mais aqui/ })).toBeChecked();
  await remove.getByRole('button', { name: 'Tirar próximos plantões' }).click();
  await expect(card).toContainText('Sem escala cadastrada');
  await card.getByRole('button', { name: 'Remover escala' }).click();
  await remove.getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(card).toHaveCount(0);
});
