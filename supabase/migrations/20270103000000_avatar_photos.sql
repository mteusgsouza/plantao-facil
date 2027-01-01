-- Foto de perfil enviada pela própria pessoa (A-30). Bucket público com UM arquivo por pessoa, em caminho fixo
-- `<auth.uid()>/avatar.jpg`; a URL pública vai em `profiles.avatar_url`, então `group_people()` não muda.
-- O app reduz a foto no aparelho (JPEG 320×320); o bucket recusa outro tipo e arquivo grande.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 204800, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- O nome é conferido por inteiro: ninguém enche o bucket com outros arquivos. Nada para `anon`: a leitura pública é
-- pela URL do bucket, que não passa por estas policies.
drop policy if exists "avatars: ler a própria foto" on storage.objects;
create policy "avatars: ler a própria foto" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');

drop policy if exists "avatars: enviar a própria foto" on storage.objects;
create policy "avatars: enviar a própria foto" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');

drop policy if exists "avatars: trocar a própria foto" on storage.objects;
create policy "avatars: trocar a própria foto" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');

drop policy if exists "avatars: apagar a própria foto" on storage.objects;
create policy "avatars: apagar a própria foto" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
