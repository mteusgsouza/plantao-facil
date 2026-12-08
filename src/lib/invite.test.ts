import { describe, expect, it } from 'vitest';
import { generateInviteCode, findGroupByInvite, inviteCodeFromInput, inviteLink, inviteShareText } from './invite';
import { groups } from './mock/seed';

describe('findGroupByInvite', () => {
  it('acha por código com qualquer caixa e espaços', () => {
    expect(findGroupByInvite(groups, 'uti-4821')?.id).toBe('g1');
    expect(findGroupByInvite(groups, '  ps - 3170 ')?.id).toBe('g2');
    expect(findGroupByInvite(groups, 'MOV-2026')?.id).toBe('g3');
  });
  it('acha por link com o código no fim ou em ?code=', () => {
    expect(findGroupByInvite(groups, 'https://escala.exemplo/convite/MOV-2026')?.id).toBe('g3');
    expect(findGroupByInvite(groups, 'https://escala.exemplo/convite/mov-2026/?x=1')?.id).toBe('g3');
    expect(findGroupByInvite(groups, 'https://escala.exemplo/entrar?code=PS-3170')?.id).toBe('g2');
  });
  it('sem match, vazio ou grupo sem código: undefined', () => {
    expect(findGroupByInvite(groups, 'XYZ-0000')).toBeUndefined();
    expect(findGroupByInvite(groups, '   ')).toBeUndefined();
    expect(findGroupByInvite([{ ...groups[0]!, inviteCode: undefined }], 'UTI-4821')).toBeUndefined();
  });
});

describe('generateInviteCode', () => {
  it('usa iniciais do nome e 4 dígitos', () => {
    expect(generateInviteCode('Centro Cirúrgico', 'g9', [])).toMatch(/^CC-\d{4}$/);
    expect(generateInviteCode('Maternidade Odete Valadares (MOV)', 'g9', [])).toMatch(/^MOV-\d{4}$/);
    expect(generateInviteCode('UTI', 'g9', [])).toMatch(/^U-\d{4}$|^UTI-\d{4}$/);
    expect(generateInviteCode('--', 'g9', [])).toMatch(/^GRP-\d{4}$/);
  });
  it('é determinístico e não colide', () => {
    const a = generateInviteCode('Centro Cirúrgico', 'g9', []);
    expect(generateInviteCode('Centro Cirúrgico', 'g9', [])).toBe(a);
    const b = generateInviteCode('Centro Cirúrgico', 'g9', [a]);
    expect(b).not.toBe(a);
    expect(b).toMatch(/^CC-\d{4}$/);
  });
});

describe('inviteLink', () => {
  it('monta o link do onboarding com o código normalizado, que volta a ser lido', () => {
    const link = inviteLink('https://app.test', ' uti-4821 ');
    expect(link).toBe('https://app.test/onboarding?code=UTI-4821');
    expect(inviteCodeFromInput(link)).toBe('UTI-4821');
  });
  it('texto do compartilhar cita o grupo', () => {
    expect(inviteShareText('UTI')).toContain('grupo UTI');
  });
});
