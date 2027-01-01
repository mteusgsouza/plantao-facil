import { describe, expect, it } from 'vitest';
import type { User } from '../types';
import { hhmmFromTime, nameSourceOf, withProfile, type Profile } from './profile';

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
  it('sem nome no perfil cai no nome do mock; sem mock fica vazio, nunca o e-mail', () => {
    expect(withProfile(mock, { ...profile, full_name: '  ' })?.name).toBe('Mateus Lima');
    expect(withProfile(undefined, { ...profile, full_name: null })).toMatchObject({
      id: 'uuid-1',
      name: '',
    });
  });
});

describe('foto do perfil', () => {
  it('foto removida não continua pela cópia local', () => {
    const local = {
      id: 'u1',
      name: 'Eu',
      email: '',
      avatarUrl: 'https://x/velha.png',
      quietStart: '22:00',
      quietEnd: '06:00',
    };
    expect(withProfile(local, { ...profile, avatar_url: null })?.avatarUrl).toBeUndefined();
  });
});

describe('nameSourceOf', () => {
  const uploaded = 'https://x/storage/v1/object/public/avatars/id/avatar.jpg?v=1';
  it('foto do Google indica nome vindo de lá', () => {
    expect(nameSourceOf(profile)).toBe('google');
  });
  it('foto enviada pela pessoa não diz que veio do Google', () => {
    expect(nameSourceOf({ ...profile, avatar_url: uploaded })).toBe('saved');
    expect(nameSourceOf({ ...profile, avatar_url: null })).toBe('saved');
  });
  it('sem nome ou sem perfil', () => {
    expect(nameSourceOf({ ...profile, full_name: ' ' })).toBe('none');
    expect(nameSourceOf(null)).toBe('none');
  });
});
