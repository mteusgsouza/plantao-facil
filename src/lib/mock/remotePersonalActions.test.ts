import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/personalApi';
import type { MockState, PatternDraft } from '../types';
import { createRemotePersonalActions } from './remotePersonalActions';

vi.mock('../groups/personalApi');
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const ok = <T>(data: T) => ({ ok: true as const, data });
const bad = { ok: false as const, error: 'Sem permissão.' };
const NO_SESSION = 'Entre na sua conta para continuar.';
const EX = '11111111-2222-3333-4444-555555555555';
const RX = `rx_${EX}_66666666-7777-8888-9999-000000000000`;
const vacation = { from: '2026-12-10', to: '2026-12-24', shiftIds: ['s1', 's2'] };
const pattern = { kind: 'cycle', startTime: '07:00', dutyHours: 12, cycleHours: 48, label: '12x36' } as PatternDraft;

function setup(authUserId: string | null = AUTH, extra: Partial<MockState> = {}) {
  const refresh = vi.fn(async () => {});
  const state = { groups: [{ id: 'g', color: 'teal' }], vacations: [], shifts: [], ...extra } as unknown as MockState;
  const showUntil = vi.fn();
  const actions = createRemotePersonalActions({
    getState: () => state,
    getAuthUserId: () => authUserId,
    refresh,
    showUntil,
  });
  return { actions, refresh, showUntil };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('createPersonalSchedule', () => {
  it('sem sessão, sem nome e erro do banco não recarregam', async () => {
    expect(await setup(null).actions.createPersonalSchedule({ name: 'X', pattern })).toEqual({
      groupId: '',
      error: NO_SESSION,
    });
    const { actions, refresh } = setup();
    expect(await actions.createPersonalSchedule({ name: '  ', pattern })).toEqual({
      groupId: '',
      error: 'Informe o nome da escala.',
    });
    mocked.createPersonalScheduleRemote.mockResolvedValue(bad);
    expect(await actions.createPersonalSchedule({ name: 'X', pattern })).toEqual({ groupId: '', error: bad.error });
    expect(refresh).not.toHaveBeenCalled();
  });
  it('sucesso: nome aparado, cor padrão a próxima livre, recarrega e devolve o id', async () => {
    mocked.createPersonalScheduleRemote.mockResolvedValue(ok({ groupId: 'gp', patternId: 'pp' }));
    const { actions, refresh } = setup();
    expect(await actions.createPersonalSchedule({ name: ' Hospital X ', pattern })).toEqual({ groupId: 'gp' });
    expect(mocked.createPersonalScheduleRemote).toHaveBeenCalledWith('Hospital X', 'rose', pattern);
    expect(refresh).toHaveBeenCalledOnce();
    await actions.createPersonalSchedule({ name: 'Y', pattern, color: 'lime' });
    expect(mocked.createPersonalScheduleRemote).toHaveBeenLastCalledWith('Y', 'lime', pattern);
  });
});

describe('ações simples (guarded)', () => {
  const cases: [string, (a: ReturnType<typeof setup>['actions']) => Promise<unknown>, () => unknown][] = [
    ['savePersonalSchedule', (a) => a.savePersonalSchedule('g', pattern), () => mocked.setPersonalScheduleRemote],
    ['endPersonalSchedule', (a) => a.endPersonalSchedule('g'), () => mocked.endPersonalScheduleRemote],
    ['deletePersonalSchedule', (a) => a.deletePersonalSchedule('g'), () => mocked.deletePersonalScheduleRemote],
    ['setPersonalDayOff', (a) => a.setPersonalDayOff('s', true), () => mocked.setPersonalDayOffRemote],
    ['markPersonalVacation', (a) => a.markPersonalVacation(vacation), () => mocked.markPersonalVacationRemote],
    ['undoPersonalVacation', (a) => a.undoPersonalVacation(vacation), () => mocked.undoPersonalVacationRemote],
    [
      'changePersonalVacation',
      (a) => a.changePersonalVacation({ id: 'v', from: '2026-12-10', to: '2026-12-12', offIds: [], onIds: ['s'] }),
      () => mocked.changePersonalVacationRemote,
    ],
    [
      'addPersonalExtra',
      (a) => a.addPersonalExtra('g', { date: '2026-12-10', period: 'day' }),
      () => mocked.addPersonalExtraRemote,
    ],
    ['removePersonalExtra', (a) => a.removePersonalExtra(RX), () => mocked.removePersonalExtraRemote],
    ['undoPersonalSwap', (a) => a.undoPersonalSwap('sw'), () => mocked.undoPersonalSwapRemote],
    ['deleteContact', (a) => a.deleteContact('c'), () => mocked.deleteContactRemote],
  ];
  it.each(cases)('%s: sem sessão não chama a API', async (_n, run, fn) => {
    expect(await run(setup(null).actions)).toEqual({ ok: false, error: NO_SESSION });
    expect(fn()).not.toHaveBeenCalled();
  });
  it.each(cases)('%s: erro não recarrega; sucesso recarrega', async (_n, run, fn) => {
    const f = fn() as ReturnType<typeof vi.fn>;
    f.mockResolvedValueOnce(bad);
    const a = setup();
    expect(await run(a.actions)).toEqual({ ok: false, error: bad.error });
    expect(a.refresh).not.toHaveBeenCalled();
    f.mockResolvedValueOnce(ok(null));
    expect(await run(a.actions)).toEqual({ ok: true });
    expect(a.refresh).toHaveBeenCalledOnce();
  });
});

describe('savePersonalSchedule com férias marcadas', () => {
  const shift = {
    id: 'sx',
    groupId: 'g',
    assignedUserId: 'u1',
    originalUserId: 'u1',
    startsAt: '2030-01-10T10:00:00.000Z',
    endsAt: '2030-01-10T22:00:00.000Z',
    period: 'day',
    kind: 'regular',
    status: 'scheduled',
  };
  const vac = { id: 'v', from: '2030-01-09', to: '2030-01-12', groupId: 'g' };
  it('dá folga nos plantões da escala nova que caem nas férias', async () => {
    mocked.setPersonalScheduleRemote.mockResolvedValue(ok({ groupId: 'g', patternId: 'p' }));
    mocked.changePersonalVacationRemote.mockResolvedValue(ok('v'));
    const { actions, refresh, showUntil } = setup(AUTH, {
      vacations: [vac],
      shifts: [shift],
    } as unknown as Partial<MockState>);
    expect(await actions.savePersonalSchedule('g', pattern)).toEqual({ ok: true });
    // Férias longe (A-12): os plantões de lá são gerados antes de procurar os que faltam virar folga.
    expect(showUntil).toHaveBeenCalledWith(new Date(2030, 0, 13));
    expect(mocked.changePersonalVacationRemote).toHaveBeenCalledWith({ ...vac, offIds: [], onIds: ['sx'] });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
  it('se aplicar as férias falhar, avisa que a escala foi salva', async () => {
    mocked.setPersonalScheduleRemote.mockResolvedValue(ok({ groupId: 'g', patternId: 'p' }));
    mocked.changePersonalVacationRemote.mockResolvedValue(bad);
    const { actions } = setup(AUTH, { vacations: [vac], shifts: [shift] } as unknown as Partial<MockState>);
    expect(await actions.savePersonalSchedule('g', pattern)).toEqual({
      ok: false,
      error: `Escala salva, mas as férias não foram aplicadas: ${bad.error}`,
    });
  });
});

describe('registerPersonalSwap', () => {
  it('aprima a nota e repassa o plantão recebido com início e duração', async () => {
    mocked.registerPersonalSwapRemote.mockResolvedValue(ok('ps'));
    const { actions, refresh } = setup();
    const received = { date: '2026-12-10', period: 'day' as const, startTime: '08:00', hours: 6 };
    // Devolve o id da troca, para a mensagem de sucesso poder desfazer.
    expect(await actions.registerPersonalSwap({ shiftId: 's', contactId: 'c', note: '  oi ', received })).toEqual({
      ok: true,
      id: 'ps',
    });
    expect(mocked.registerPersonalSwapRemote).toHaveBeenCalledWith({
      shiftId: 's',
      contactId: 'c',
      note: 'oi',
      received,
    });
    await actions.registerPersonalSwap({ shiftId: 's', note: '   ', received });
    expect(mocked.registerPersonalSwapRemote).toHaveBeenLastCalledWith({
      shiftId: 's',
      contactId: null,
      note: null,
      received,
    });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe('saveContact', () => {
  const fields = { name: ' Beto ', color: 'rose' as const, icon: 'user' as const };
  it('sem sessão e nome vazio', async () => {
    expect(await setup(null).actions.saveContact(fields)).toEqual({ ok: false, error: NO_SESSION });
    expect(await setup().actions.saveContact({ ...fields, name: ' ' })).toEqual({
      ok: false,
      error: 'Escreva o nome do colega.',
    });
  });
  it('cria e devolve o id novo', async () => {
    mocked.createContactRemote.mockResolvedValue(ok('c-new'));
    const { actions, refresh } = setup();
    expect(await actions.saveContact(fields)).toEqual({ ok: true, id: 'c-new' });
    expect(mocked.createContactRemote).toHaveBeenCalledWith({ ...fields, name: 'Beto' });
    expect(refresh).toHaveBeenCalledOnce();
  });
  it('atualiza e mantém o id', async () => {
    mocked.updateContactRemote.mockResolvedValue(ok(null));
    const { actions } = setup();
    expect(await actions.saveContact({ ...fields, id: 'c1' })).toEqual({ ok: true, id: 'c1' });
    expect(mocked.updateContactRemote).toHaveBeenCalledWith('c1', { ...fields, name: 'Beto' });
  });
  it('erro do banco', async () => {
    mocked.createContactRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    expect(await actions.saveContact(fields)).toEqual({ ok: false, error: bad.error });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('férias', () => {
  it('período sem plantão também vai ao banco', async () => {
    mocked.markPersonalVacationRemote.mockResolvedValue(ok('v1'));
    const { actions, refresh } = setup();
    expect(await actions.markPersonalVacation({ ...vacation, shiftIds: [] })).toEqual({ ok: true });
    expect(mocked.markPersonalVacationRemote).toHaveBeenCalledWith({ ...vacation, shiftIds: [] });
    expect(refresh).toHaveBeenCalled();
  });
  it('desfazer manda o período e os plantões', async () => {
    mocked.undoPersonalVacationRemote.mockResolvedValue(ok(2));
    await setup().actions.undoPersonalVacation(vacation);
    expect(mocked.undoPersonalVacationRemote).toHaveBeenCalledWith(vacation);
  });
});

describe('removePersonalExtra', () => {
  it('manda o uuid do extra tirado do id do plantão', async () => {
    mocked.removePersonalExtraRemote.mockResolvedValue(ok(null));
    await setup().actions.removePersonalExtra(RX);
    expect(mocked.removePersonalExtraRemote).toHaveBeenCalledWith(EX);
  });
  it('plantão que não é extra não chama o banco', async () => {
    expect(await setup().actions.removePersonalExtra('sh_x')).toEqual({
      ok: false,
      error: 'Esse plantão não é um extra.',
    });
    expect(mocked.removePersonalExtraRemote).not.toHaveBeenCalled();
  });
});
