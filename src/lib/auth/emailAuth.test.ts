import { describe, expect, it } from 'vitest';
import {
  authErrorMessage,
  cleanCode,
  codeError,
  emailError,
  hideExistingAccount,
  newPasswordError,
  normalizeEmail,
} from './emailAuth';

describe('validação', () => {
  it('normaliza o e-mail', () => {
    expect(normalizeEmail('  Ana@Example.COM ')).toBe('ana@example.com');
  });
  it('recusa e-mail sem formato', () => {
    expect(emailError('ana@example.com')).toBeNull();
    expect(emailError('ana@example')).toBe('Digite um e-mail válido.');
    expect(emailError('')).toBe('Digite um e-mail válido.');
  });
  it('exige 8 caracteres na senha', () => {
    expect(newPasswordError('1234567')).toMatch(/pelo menos 8/);
    expect(newPasswordError('12345678')).toBeNull();
  });
  it('limpa e confere o código de 6 números', () => {
    expect(cleanCode(' 123 456 7')).toBe('123456');
    expect(codeError('12345')).toMatch(/6 números/);
    expect(codeError('123-456')).toBeNull();
  });
});

describe('hideExistingAccount', () => {
  it('e-mail que já tem conta não vira erro', () => {
    expect(hideExistingAccount({ code: 'user_already_exists' })).toBeNull();
    expect(hideExistingAccount({ code: 'email_exists' })).toBeNull();
  });
  it('sucesso e outros erros passam como vieram', () => {
    expect(hideExistingAccount(null)).toBeNull();
    expect(hideExistingAccount({ code: 'weak_password' })).toEqual({ code: 'weak_password' });
  });
});

describe('authErrorMessage', () => {
  it.each([
    ['invalid_credentials', /E-mail ou senha incorretos.*Esqueci a senha/],
    ['weak_password', /Senha fraca/],
    ['same_password', /diferente da anterior/],
    ['otp_expired', /Código errado ou vencido/],
    ['over_email_send_rate_limit', /Muitos envios/],
    ['over_request_rate_limit', /Muitas tentativas/],
    ['email_address_invalid', /não é aceito/],
  ])('%s', (code, message) => {
    expect(authErrorMessage({ code })).toMatch(message);
  });
  it('falha de rede', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', status: 0 })).toMatch(/Sem conexão/);
    expect(authErrorMessage({ name: 'TypeError' })).toMatch(/Sem conexão/);
  });
  it('erro desconhecido', () => {
    expect(authErrorMessage({ code: 'unexpected_failure', status: 500 })).toMatch(/Não deu certo/);
    expect(authErrorMessage({})).toMatch(/Não deu certo/);
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', status: 503 })).toMatch(/Não deu certo/);
  });
});
