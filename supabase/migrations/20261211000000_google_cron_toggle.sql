-- Liga/desliga o agendamento `google-sync` conforme existam agendas conectadas (A-19).
-- Ao conectar (`save_google_connection`) o job é ativado; ao desconectar ou dar erro, confere se ainda há alguém
-- conectado: se houver, mantém; se não, desativa. Sem ninguém conectado o pg_cron nem dispara o job.
-- O job em si vive fora das migrations (supabase/cron/google-sync.cron.sql): se o pg_cron ou o job não existirem
-- (ex.: `db reset` local), a função não faz nada.

create or replace function public.google_sync_cron_refresh()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job bigint;
  v_active boolean;
  v_want boolean;
begin
  if to_regclass('cron.job') is null then
    return;
  end if;
  execute 'select jobid, active from cron.job where jobname = $1' into v_job, v_active using 'google-sync';
  if v_job is null then
    return;
  end if;
  v_want := exists (select 1 from public.google_integrations gi where gi.status = 'connected');
  if v_want is distinct from v_active then
    execute 'select cron.alter_job(job_id := $1, active := $2)' using v_job, v_want;
  end if;
end;
$$;

create or replace function public.trg_google_cron_refresh()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.google_sync_cron_refresh();
  return null;
end;
$$;

drop trigger if exists google_integrations_cron_refresh on public.google_integrations;
create trigger google_integrations_cron_refresh
  after insert or delete or update of status on public.google_integrations
  for each statement execute function public.trg_google_cron_refresh();

revoke execute on function public.google_sync_cron_refresh() from public, anon, authenticated;
revoke execute on function public.trg_google_cron_refresh() from public, anon, authenticated;
grant execute on function public.google_sync_cron_refresh() to service_role;
