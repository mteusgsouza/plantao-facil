// Confirmar o código e depois gravar a senha (A-27). O código só vale uma vez: se a senha falhar, a nova tentativa
// repete apenas a gravação da senha.
import type { AuthFailure } from './emailAuth';

type Step = () => Promise<AuthFailure | null>;

export interface CodeStepResult {
  /** O código já foi aceito (agora ou antes): não pedir de novo. */
  verified: boolean;
  error: AuthFailure | null;
}

export async function verifyThenSetPassword(args: {
  verified: boolean;
  verify: Step;
  setPassword: Step;
  /** Cadastro: a senha já ser a digitada é sucesso. Na troca de senha é erro. */
  samePasswordIsOk: boolean;
}): Promise<CodeStepResult> {
  if (!args.verified) {
    const error = await args.verify();
    if (error) return { verified: false, error };
  }
  const error = await args.setPassword();
  if (!error || (args.samePasswordIsOk && error.code === 'same_password')) return { verified: true, error: null };
  return { verified: true, error };
}
