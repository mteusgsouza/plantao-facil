-- Alterar as datas de férias já marcadas (P-09, C-11; pedido do usuário em 2026-12-08: depois de marcar não havia
-- como mudar). Numa transação só: tira a folga dos plantões que saem do período, muda as datas e dá folga nos que
-- entram. O cliente calcula as duas listas (`vacationChangePlan`); `set_personal_days_off` confere cada plantão.

create or replace function public.change_personal_vacation(
  p_id uuid, p_from date, p_to date, p_off text[] default '{}', p_on text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_from is null or p_to is null then
    raise exception 'Escolha o primeiro e o último dia.' using errcode = 'P0001';
  end if;
  if p_to < p_from then
    raise exception 'O último dia vem antes do primeiro.' using errcode = 'P0001';
  end if;
  if p_to - p_from >= 120 then
    raise exception 'Escolha no máximo 120 dias de uma vez.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('personal_vacations:' || v_uid::text, 0));
  if not exists (select 1 from public.personal_vacations v where v.id = p_id and v.user_id = v_uid) then
    raise exception 'Férias não encontradas.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.personal_vacations v
     where v.user_id = v_uid and v.id <> p_id and v.from_date <= p_to and v.to_date >= p_from
  ) then
    raise exception 'Esse período se sobrepõe a férias que você já marcou. Desfaça as outras antes.'
      using errcode = 'P0001';
  end if;

  if p_off is not null and cardinality(p_off) > 0 then
    perform public.set_personal_days_off(p_off, false);
  end if;
  update public.personal_vacations v set from_date = p_from, to_date = p_to where v.id = p_id;
  if p_on is not null and cardinality(p_on) > 0 then
    perform public.set_personal_days_off(p_on, true);
  end if;
  return p_id;
end;
$$;

revoke execute on function public.change_personal_vacation(uuid, date, date, text[], text[]) from public, anon;
grant execute on function public.change_personal_vacation(uuid, date, date, text[], text[]) to authenticated;
