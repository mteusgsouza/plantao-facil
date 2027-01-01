import { now } from '../clock';
import { supabaseBrowser } from '../supabase/client';
import { AVATAR_BUCKET, avatarPath, isUploadedAvatar, providerPhoto, versionedUrl } from './avatar';
import { publishProfile } from './profileEvents';

async function currentUser() {
  const { data } = await supabaseBrowser().auth.getUser();
  return data.user;
}

const bucket = () => supabaseBrowser().storage.from(AVATAR_BUCKET);

/** Grava `profiles.avatar_url` e avisa as telas. Sem linha atualizada conta como falha. */
async function setAvatarUrl(id: string, url: string | null): Promise<boolean> {
  const { data, error } = await supabaseBrowser()
    .from('profiles')
    .update({ avatar_url: url })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error || !data) return false;
  publishProfile(id, { avatar_url: url });
  return true;
}

/** Envia a foto já preparada e aponta o perfil para ela. `previousUrl` é a foto atual do perfil. */
export async function saveMyAvatar(photo: Blob, previousUrl: string | null): Promise<boolean> {
  try {
    const user = await currentUser();
    if (!user) return false;
    const path = avatarPath(user.id);
    const sent = await bucket().upload(path, photo, { upsert: true, contentType: 'image/jpeg' });
    if (sent.error) return false;
    const url = versionedUrl(bucket().getPublicUrl(path).data.publicUrl, now().getTime());
    if (await setAvatarUrl(user.id, url)) return true;
    // Primeira foto que o perfil não aceitou: não deixa um arquivo público que ninguém vê nem consegue remover.
    if (!isUploadedAvatar(previousUrl)) await bucket().remove([path]);
    return false;
  } catch {
    return false;
  }
}

/**
 * Apaga o arquivo e volta para a foto do Google (ou para o desenho). O arquivo sai primeiro: se o perfil falhar, o
 * botão "Remover foto" continua na tela e dá para tentar de novo.
 */
export async function removeMyAvatar(): Promise<boolean> {
  try {
    const user = await currentUser();
    if (!user) return false;
    const removed = await bucket().remove([avatarPath(user.id)]);
    if (removed.error) return false;
    return await setAvatarUrl(user.id, providerPhoto(user.user_metadata));
  } catch {
    return false;
  }
}
