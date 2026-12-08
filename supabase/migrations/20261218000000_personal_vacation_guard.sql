-- Férias bloqueiam plantão novo na escala pessoal (P-09, C-11; pedido do usuário em 2026-12-08).
-- O período de férias é para a pessoa não marcar plantão nele: extra pessoal (`add_personal_extra`) e o plantão da
-- troca (`register_personal_swap`) entram como `extra_shifts` do grupo pessoal, então um gatilho só cobre os dois.
-- Vale o período da mesma escala ou o de todas as escalas (`group_id` nulo).

create or replace function public.guard_personal_vacation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_personal_group(new.group_id) and exists (
    select 1 from public.personal_vacations v
     where v.user_id = new.created_by
       and (v.group_id is null or v.group_id = new.group_id)
       and new.date between v.from_date and v.to_date
  ) then
    raise exception 'Esse dia está nas suas férias. Desfaça as férias para marcar plantão nele.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_personal_vacation() from public, anon, authenticated;

drop trigger if exists extra_shifts_personal_vacation on public.extra_shifts;
create trigger extra_shifts_personal_vacation
  before insert on public.extra_shifts
  for each row execute function public.guard_personal_vacation();
