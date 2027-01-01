import { describe, expect, it, vi } from 'vitest';
import { verifyThenSetPassword } from './codeSteps';

const ok = () => vi.fn().mockResolvedValue(null);
const fail = (code: string) => vi.fn().mockResolvedValue({ code });

describe('verifyThenSetPassword', () => {
  it('código errado não grava a senha', async () => {
    const setPassword = ok();
    const r = await verifyThenSetPassword({
      verified: false,
      verify: fail('otp_expired'),
      setPassword,
      samePasswordIsOk: true,
    });
    expect(r).toEqual({ verified: false, error: { code: 'otp_expired' } });
    expect(setPassword).not.toHaveBeenCalled();
  });
  it('código certo grava a senha', async () => {
    const setPassword = ok();
    const r = await verifyThenSetPassword({ verified: false, verify: ok(), setPassword, samePasswordIsOk: false });
    expect(r).toEqual({ verified: true, error: null });
    expect(setPassword).toHaveBeenCalledOnce();
  });
  it('depois de aceito, repete só a senha', async () => {
    const verify = ok();
    const r = await verifyThenSetPassword({
      verified: true,
      verify,
      setPassword: fail('weak_password'),
      samePasswordIsOk: false,
    });
    expect(r).toEqual({ verified: true, error: { code: 'weak_password' } });
    expect(verify).not.toHaveBeenCalled();
  });
  it('mesma senha é sucesso no cadastro e erro na troca', async () => {
    const args = { verified: true, verify: ok(), setPassword: fail('same_password') };
    expect((await verifyThenSetPassword({ ...args, samePasswordIsOk: true })).error).toBeNull();
    expect((await verifyThenSetPassword({ ...args, samePasswordIsOk: false })).error).toEqual({
      code: 'same_password',
    });
  });
});
