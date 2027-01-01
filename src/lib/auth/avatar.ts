// Foto de perfil enviada pela própria pessoa (A-30). Puro e testado.

export const AVATAR_BUCKET = 'avatars';
export const AVATAR_SIZE = 320;
export const AVATAR_QUALITY = 0.85;

export const IMAGE_ERROR = 'Não deu para abrir essa imagem. Escolha outra foto.';
export const SAVE_ERROR = 'Não foi possível salvar a foto. Tente de novo.';
export const REMOVE_ERROR = 'Não foi possível remover a foto. Tente de novo.';

/** Um arquivo por pessoa, em caminho fixo: é o único nome que o banco aceita (policies do Storage). */
export const avatarPath = (authUserId: string): string => `${authUserId}/avatar.jpg`;

/** URL pública com a versão, para o navegador não mostrar a foto anterior guardada em cache. */
export const versionedUrl = (publicUrl: string, version: number): string => `${publicUrl}?v=${version}`;

/** A foto foi enviada pela pessoa (mora no nosso bucket), e não veio do Google. */
export const isUploadedAvatar = (url: string | null | undefined): boolean =>
  !!url && url.includes(`/storage/v1/object/public/${AVATAR_BUCKET}/`);

/** Foto que veio com a conta Google, para voltar a ela ao remover a enviada. */
export function providerPhoto(metadata: Record<string, unknown> | null | undefined): string | null {
  for (const key of ['avatar_url', 'picture']) {
    const value = metadata?.[key];
    if (typeof value === 'string' && value) return value;
  }
  return null;
}

/** Maior quadrado central da imagem (recorte antes de reduzir). */
export function centerSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}
