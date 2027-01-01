import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { removeMyAvatar, saveMyAvatar } from './avatarApi';
import { onProfileChange } from './profileEvents';

const db = vi.hoisted(() => ({
  user: null as { id: string; user_metadata: Record<string, unknown> } | null,
  upload: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  row: { data: { id: 'uid' } as { id: string } | null, error: null as unknown },
}));

vi.mock('../supabase/client', () => ({
  supabaseBrowser: () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    storage: {
      from: () => ({
        upload: db.upload,
        remove: db.remove,
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://s/storage/v1/object/public/avatars/${path}` } }),
      }),
    },
    from: () => ({
      update: (patch: unknown) => {
        db.update(patch);
        return { eq: () => ({ select: () => ({ maybeSingle: async () => db.row }) }) };
      },
    }),
  }),
}));

const UPLOADED = 'https://s/storage/v1/object/public/avatars/uid/avatar.jpg?v=1';
const photo = new Blob(['x'], { type: 'image/jpeg' });
const heard = vi.fn();
let stop = () => {};

beforeEach(() => {
  db.user = { id: 'uid', user_metadata: {} };
  db.upload.mockResolvedValue({ error: null });
  db.remove.mockResolvedValue({ error: null });
  db.row = { data: { id: 'uid' }, error: null };
  stop = onProfileChange(heard);
});
afterEach(() => {
  stop();
  vi.clearAllMocks();
});

describe('saveMyAvatar', () => {
  it('envia no caminho fixo, grava a URL com versão e avisa as telas', async () => {
    await expect(saveMyAvatar(photo, null)).resolves.toBe(true);
    expect(db.upload).toHaveBeenCalledWith('uid/avatar.jpg', photo, { upsert: true, contentType: 'image/jpeg' });
    const url = expect.stringMatching(/\/avatars\/uid\/avatar\.jpg\?v=\d+$/);
    expect(db.update).toHaveBeenCalledWith({ avatar_url: url });
    expect(heard).toHaveBeenCalledWith('uid', { avatar_url: url });
  });

  it('falha no envio não mexe no perfil', async () => {
    db.upload.mockResolvedValue({ error: { message: 'x' } });
    await expect(saveMyAvatar(photo, null)).resolves.toBe(false);
    expect(db.update).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
  });

  it.each([
    ['erro', { data: null, error: { message: 'x' } }],
    ['nenhuma linha', { data: null, error: null }],
  ])('perfil que não grava (%s) não finge sucesso e tira o arquivo sem dono', async (_, row) => {
    db.row = row;
    await expect(saveMyAvatar(photo, null)).resolves.toBe(false);
    expect(db.remove).toHaveBeenCalledWith(['uid/avatar.jpg']);
    expect(heard).not.toHaveBeenCalled();
  });

  it('quem já tinha foto enviada não perde o arquivo quando o perfil não grava', async () => {
    db.row = { data: null, error: { message: 'x' } };
    await expect(saveMyAvatar(photo, UPLOADED)).resolves.toBe(false);
    expect(db.remove).not.toHaveBeenCalled();
  });

  it('sem sessão ou sem rede é falha', async () => {
    db.user = null;
    await expect(saveMyAvatar(photo, null)).resolves.toBe(false);
    db.user = { id: 'uid', user_metadata: {} };
    db.upload.mockRejectedValue(new TypeError('offline'));
    await expect(saveMyAvatar(photo, null)).resolves.toBe(false);
  });
});

describe('removeMyAvatar', () => {
  it('apaga o arquivo e volta para a foto do Google', async () => {
    db.user = { id: 'uid', user_metadata: { picture: 'https://g/p' } };
    await expect(removeMyAvatar()).resolves.toBe(true);
    expect(db.remove).toHaveBeenCalledWith(['uid/avatar.jpg']);
    expect(db.update).toHaveBeenCalledWith({ avatar_url: 'https://g/p' });
  });

  it('sem Google volta para o desenho', async () => {
    await expect(removeMyAvatar()).resolves.toBe(true);
    expect(db.update).toHaveBeenCalledWith({ avatar_url: null });
    expect(heard).toHaveBeenCalledWith('uid', { avatar_url: null });
  });

  it('se o arquivo não sai, o perfil fica como está', async () => {
    db.remove.mockResolvedValue({ error: { message: 'x' } });
    await expect(removeMyAvatar()).resolves.toBe(false);
    expect(db.update).not.toHaveBeenCalled();
  });

  it('sem sessão ou sem rede é falha', async () => {
    db.user = null;
    await expect(removeMyAvatar()).resolves.toBe(false);
    db.user = { id: 'uid', user_metadata: {} };
    db.remove.mockRejectedValue(new TypeError('offline'));
    await expect(removeMyAvatar()).resolves.toBe(false);
  });
});
