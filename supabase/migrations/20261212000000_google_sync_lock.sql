-- Trava por usuário na sincronização com o Google (A-18): o app ("Sincronizar agora", primeira sincronização) e o
-- cron nunca sincronizam a mesma pessoa ao mesmo tempo (duas rodadas juntas criariam eventos em dobro ou duas
-- agendas "Plantões"). A trava expira sozinha (a função tem orçamento de ~2 min), então uma rodada que morreu no meio
-- não prende ninguém.

alter table public.google_integrations add column if not exists sync_lock_until timestamptz;
-- Sem grant novo: o app continua lendo só as colunas listadas na migration da Fase 9.

-- Pega a trava; `false` se outra rodada está em andamento. Também empurra a próxima rodada do cron para daqui a 15 min
-- (a sincronização pedida pelo app conta como a rodada; uma mudança de escala durante ela volta `next_sync_at` para
-- agora pelas triggers, e a rodada seguinte pega).
create or replace function public.google_try_lock(p_user uuid, p_seconds int default 180)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.google_integrations gi
     set sync_lock_until = now() + make_interval(secs => greatest(30, least(coalesce(p_seconds, 180), 600))),
         next_sync_at = greatest(gi.next_sync_at, now() + interval '15 minutes')
   where gi.user_id = p_user and gi.status = 'connected'
     and (gi.sync_lock_until is null or gi.sync_lock_until <= now());
  return found;
end;
$$;

create or replace function public.google_unlock(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.google_integrations set sync_lock_until = null where user_id = p_user;
$$;

-- O cron não reivindica quem está travado (senão empurraria a pessoa 15 min sem sincronizar).
create or replace function public.google_claim_due(p_limit int default 50)
returns table (user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
    with due as (
      select gi.user_id from public.google_integrations gi
       where gi.status = 'connected' and gi.next_sync_at <= now()
         and (gi.sync_lock_until is null or gi.sync_lock_until <= now())
       order by gi.next_sync_at
       limit greatest(1, least(coalesce(p_limit, 50), 200))
       for update skip locked
    )
    update public.google_integrations gi set next_sync_at = now() + interval '15 minutes'
      from due where gi.user_id = due.user_id
    returning gi.user_id;
end;
$$;

revoke execute on function public.google_try_lock(uuid, int) from public, anon, authenticated;
revoke execute on function public.google_unlock(uuid) from public, anon, authenticated;
revoke execute on function public.google_claim_due(int) from public, anon, authenticated;
grant execute on function public.google_try_lock(uuid, int) to service_role;
grant execute on function public.google_unlock(uuid) to service_role;
grant execute on function public.google_claim_due(int) to service_role;
