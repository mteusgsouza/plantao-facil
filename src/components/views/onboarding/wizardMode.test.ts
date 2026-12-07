import { describe, expect, it } from 'vitest';
import { savedToast, wizardMode } from './wizardMode';

describe('wizardMode', () => {
  it('gerente sem escala (primeiro acesso de quem criou o grupo) cadastra, não "muda"', () => {
    expect(wizardMode({ join: false, isManager: true, hasCurrent: false })).toMatchObject({
      direct: true,
      title: 'Cadastrar minha escala',
      confirmLabel: 'Salvar escala',
    });
  });
  it('gerente com escala muda direto', () => {
    expect(wizardMode({ join: false, isManager: true, hasCurrent: true }).title).toBe('Mudar minha escala');
  });
  it('membro com escala pede mudança; sem escala ou entrando, cadastra', () => {
    expect(wizardMode({ join: false, isManager: false, hasCurrent: true }).title).toBe('Pedir mudança de escala');
    expect(wizardMode({ join: false, isManager: false, hasCurrent: false }).title).toBe('Cadastrar minha escala');
    expect(wizardMode({ join: true, isManager: false, hasCurrent: false }).title).toBe('Cadastrar minha escala');
  });
  it('escala pessoal salva direto, com título de cadastro ou de mudança', () => {
    expect(wizardMode({ join: false, isManager: true, hasCurrent: false, personal: true })).toEqual({
      direct: true,
      title: 'Cadastrar minha escala',
      confirmLabel: 'Salvar escala',
    });
    expect(wizardMode({ join: false, isManager: true, hasCurrent: true, personal: true }).title).toBe(
      'Mudar minha escala',
    );
  });
});

describe('savedToast', () => {
  it('escala pessoal: sem gerente nem grupo no texto', () => {
    expect(savedToast({ direct: true, personal: true, join: false, label: '12x36', groupName: 'Hospital X' })).toEqual({
      title: 'Escala 12x36 salva',
      description: 'Seus plantões já aparecem no calendário.',
    });
  });
  it('gerente aplica direto e membro envia pedido', () => {
    expect(savedToast({ direct: true, join: false, label: '12x36', groupName: 'UTI' }).title).toBe(
      'Escala 12x36 salva em UTI',
    );
    expect(
      savedToast({ direct: false, join: true, label: '12x36', groupName: 'UTI', managerName: 'Ana Souza' }).title,
    ).toBe('Pedido enviado para Ana');
  });
});
