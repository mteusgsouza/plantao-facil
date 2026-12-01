import { describe, expect, it } from 'vitest';
import type { User } from '../types';
import { hhmmFromTime, withProfile, type Profile } from './profile';

const mock: User = {
  id: 'u1',
  name: 'Mateus Lima',
  email: 'mateus@hospital.exemplo',
  quietStart: '22:00',
  quietEnd: '06:00',
};
const profile: Profile = {
  id: 'uuid-1',
  full_name: 'Ana Real',
  email: 'ana@gmail.example',
  avatar_url: 'https://lh3.googleusercontent.com/a/foto',
  timezone: 'America/Sao_Paulo',
  quiet_start: '23:00:00',
  quiet_end: '07:00:00',
  onboarded_at: null,
};

describe('hhmmFromTime', () => {
  it('corta os segundos do time do Postgres', () => {
    expect(hhmmFromTime('23:00:00', '22:00')).toBe('23:00');
  });
  it('usa o padrão quando vazio ou inválido', () => {
    expect(hhmmFromTime(null, '22:00')).toBe('22:00');
    expect(hhmmFromTime('x', '06:00')).toBe('06:00');
  });
});

describe('withProfile', () => {
  it('sem perfil devolve o usuário do mock', () => {
    expect(withProfile(mock, null)).toBe(mock);
  });
  it('nome, e-mail, foto e silêncio vêm do perfil; id do mock continua', () => {
    expect(withProfile(mock, profile)).toEqual({
      id: 'u1',
      name: 'Ana Real',
      email: 'ana@gmail.example',
      avatarUrl: 'https://lh3.googleusercontent.com/a/foto',
      quietStart: '23:00',
      quietEnd: '07:00',
    });
  });
  it('sem nome no perfil cai no nome do mock; sem mock usa o e-mail', () => {
    expect(withProfile(mock, { ...profile, full_name: '  ' })?.name).toBe('Mateus Lima');
    expect(withProfile(undefined, { ...profile, full_name: null })).toMatchObject({
      id: 'uuid-1',
      name: 'ana@gmail.example',
    });
  });
});
