import { describe, expect, it } from 'vitest';
import { acceptedTitle, SWAP_KIND_LABEL, TRANSFER_LABEL, TRANSFER_TONE } from './transferLabels';

describe('transferLabels', () => {
  it('rotula cada tipo de evento e de pedido', () => {
    expect(TRANSFER_LABEL.swap).toBe('troca');
    expect(TRANSFER_TONE.return).toBe('ok');
    expect(SWAP_KIND_LABEL.undo).toBe('Pedido para desfazer troca');
    expect(SWAP_KIND_LABEL.return).toBe('Pedido de devolução');
  });
  it('acceptedTitle só existe para pedidos aceitos', () => {
    expect(acceptedTitle('swap', 'accepted', 'Ana')).toBe('Trocado com Ana');
    expect(acceptedTitle('undo', 'accepted', 'Ana')).toBe('Troca desfeita com Ana');
    expect(acceptedTitle('return', 'accepted', 'Ana')).toBe('Plantão devolvido por Ana');
    expect(acceptedTitle('return', 'rejected', 'Ana')).toBeNull();
  });
});
