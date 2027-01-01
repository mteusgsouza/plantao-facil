import { saveGroup, readContext } from './support/state';
import { test, expect } from './support/fixtures';
import { approveNextScale, createGroupWithSchedule, joinWithCode, readInviteCode } from './support/onboarding';

/**
 * Fluxo 1 (H-01): a gerente cria o grupo e cadastra a escala; B e C entram pelo código e A aprova; o calendário
 * deles mostra os plantões. Tudo pela interface; o grupo fica para os specs seguintes.
 */
test('gerente cria o grupo, membros entram pelo código e veem os plantões', async ({ as }) => {
  const groupName = `UTI e2e ${readContext().runId}`;
  const ana = await as('gerente');
  const bruno = await as('membro');
  const carla = await as('colega');

  await createGroupWithSchedule(ana, groupName, ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']);
  await expect(ana.getByRole('heading', { name: 'Minhas escalas' })).toBeVisible();
  const code = await readInviteCode(ana);
  saveGroup({ name: groupName, code });

  await joinWithCode(bruno, code, ['seg', 'qua', 'sex']);
  await joinWithCode(carla, code, ['ter', 'qui']);

  await ana.goto('/gerente/pedidos?tab=escalas');
  await expect(ana.getByText('Bruno Membro')).toBeVisible();
  await approveNextScale(ana);
  await approveNextScale(ana);
  await expect(ana.getByText('Nenhum pedido de escala pendente')).toBeVisible();

  await bruno.goto('/calendario');
  await bruno.getByRole('radio', { name: 'Lista' }).click();
  await expect(bruno.getByText(`Diurno · ${groupName}`).first()).toBeVisible();
  // Em dia de plantão do Bruno (seg, qua, sex), das 07h às 19h, o cartão diz que ele já está de plantão.
  await expect(bruno.getByText(/^(Próximo plantão|Você está de plantão)$/)).toBeVisible();

  await carla.goto('/calendario');
  await carla.getByRole('radio', { name: 'Lista' }).click();
  await expect(carla.getByText(`Diurno · ${groupName}`).first()).toBeVisible();
});
