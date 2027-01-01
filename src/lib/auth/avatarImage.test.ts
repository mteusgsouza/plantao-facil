import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_ERROR } from './avatar';
import { prepareAvatar } from './avatarImage';

const context = { fillStyle: '', imageSmoothingQuality: '', fillRect: vi.fn(), drawImage: vi.fn() };
const output = new Blob(['jpeg'], { type: 'image/jpeg' });
const canvas = {
  width: 0,
  height: 0,
  getContext: vi.fn(() => context),
  toBlob: vi.fn((done: (b: Blob | null) => void) => done(output)),
};
const revoke = vi.fn();
let opens = true;

class FakeImage {
  naturalWidth = 400;
  naturalHeight = 300;
  onload = () => {};
  onerror = () => {};
  set src(_url: string) {
    queueMicrotask(() => (opens ? this.onload() : this.onerror()));
  }
}

beforeEach(() => {
  opens = true;
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: revoke });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('prepareAvatar', () => {
  it('corta o centro, reduz para 320 e exporta JPEG sobre fundo branco', async () => {
    await expect(prepareAvatar(new Blob())).resolves.toBe(output);
    expect([canvas.width, canvas.height]).toEqual([320, 320]);
    expect(context.fillStyle).toBe('white');
    expect(context.drawImage).toHaveBeenCalledWith(expect.any(FakeImage), 50, 0, 300, 300, 0, 0, 320, 320);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.85);
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });

  it('arquivo que não abre vira erro simples e libera a URL', async () => {
    opens = false;
    await expect(prepareAvatar(new Blob())).rejects.toThrow(IMAGE_ERROR);
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });

  it('sem JPEG do canvas também é erro', async () => {
    canvas.toBlob.mockImplementationOnce((done) => done(null));
    await expect(prepareAvatar(new Blob())).rejects.toThrow(IMAGE_ERROR);
  });
});
