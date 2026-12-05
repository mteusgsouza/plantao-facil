import { describe, expect, it } from 'vitest';
import { wizardMode } from './wizardMode';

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
});
