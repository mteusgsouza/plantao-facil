import { test, expect } from './support/fixtures';

/**
 * Fluxo 2 (H-01): Bruno pede troca a Carla (oferece uma data dela), Carla aceita e o plantão passa a mostrar com
 * quem foi trocado. As datas são lidas da tela (dependem do dia em que o teste roda).
 */
test('membro pede troca, colega aceita e o plantão mostra a troca', async ({ as }) => {
  const bruno = await as('membro');
  const carla = await as('colega');

  await bruno.goto('/trocas/nova');
  await bruno
    .getByText(/^(seg|qua|sex), \d\d\/\d\d$/)
    .nth(3)
    .click();
  await bruno.getByText('Carla Colega').click();
  const offer = bruno.getByText(/^(ter|qui) \d\d\/\d\d$/).first();
  const offerLabel = (await offer.innerText()).trim();
  await offer.click();
  await bruno.getByRole('textbox', { name: 'Mensagem' }).fill('Posso trocar? Obrigado.');
  await bruno.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(bruno.getByText('Pendente')).toBeVisible();
  await expect(bruno.getByText(`Você oferece: ${offerLabel}`)).toBeVisible();

  await carla.goto('/pedidos?tab=trocas');
  await expect(carla.getByText('pede que você cubra')).toBeVisible();
  await carla.getByText(`${offerLabel} 07h`).click();
  await carla.getByRole('button', { name: 'Aceitar' }).click();
  await carla.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(carla.getByText('Nenhum pedido para você')).toBeVisible();

  await bruno.goto('/calendario');
  await bruno.getByRole('radio', { name: 'Lista' }).click();
  await expect(bruno.getByText('Trocado com Carla').first()).toBeVisible();
  await bruno.getByText(offerLabel.replace(' ', ', ')).click();
  // A lista também tem o selo "Trocado" e só some depois da navegação: espera o detalhe e olha o que está visível.
  await expect(bruno.getByRole('heading', { name: 'Detalhe do plantão' })).toBeVisible();
  await expect(bruno.getByText('Trocado', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(bruno.getByText('Plantão original · Carla Colega')).toBeVisible();
});
