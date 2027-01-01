import { describe, expect, it } from 'vitest';
import { avatarPath, centerSquare, isUploadedAvatar, providerPhoto, versionedUrl } from './avatar';

const UPLOADED = 'https://x.supabase.co/storage/v1/object/public/avatars/abc/avatar.jpg?v=1';

describe('centerSquare', () => {
  it.each([
    [400, 300, { x: 50, y: 0, side: 300 }],
    [300, 400, { x: 0, y: 50, side: 300 }],
    [200, 200, { x: 0, y: 0, side: 200 }],
    [301, 200, { x: 50, y: 0, side: 200 }],
  ])('%i×%i', (width, height, expected) => {
    expect(centerSquare(width, height)).toEqual(expected);
  });
});

describe('endereço da foto', () => {
  it('caminho fixo por pessoa e versão na URL', () => {
    expect(avatarPath('abc')).toBe('abc/avatar.jpg');
    expect(versionedUrl('https://x/a.jpg', 42)).toBe('https://x/a.jpg?v=42');
  });
  it('só a do nosso bucket conta como enviada', () => {
    expect(isUploadedAvatar(UPLOADED)).toBe(true);
    expect(isUploadedAvatar('https://lh3.googleusercontent.com/a/foto')).toBe(false);
    expect(isUploadedAvatar(null)).toBe(false);
    expect(isUploadedAvatar(undefined)).toBe(false);
  });
});

describe('providerPhoto', () => {
  it('usa avatar_url ou picture do Google', () => {
    expect(providerPhoto({ avatar_url: 'https://g/a', picture: 'https://g/p' })).toBe('https://g/a');
    expect(providerPhoto({ avatar_url: '', picture: 'https://g/p' })).toBe('https://g/p');
  });
  it('sem foto do Google é null (volta para o desenho)', () => {
    expect(providerPhoto({ full_name: 'Ana' })).toBeNull();
    expect(providerPhoto(undefined)).toBeNull();
  });
});
