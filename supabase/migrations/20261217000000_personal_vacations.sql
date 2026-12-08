-- Períodos de férias da escala pessoal (P-09, V-08, A-23). Até aqui as férias só viravam folga nos plantões do período
-- e o período em si não ficava guardado; agora ele é gravado para o calendário pintar todos os dias, com ou sem plantão.
-- Só o dono lê (RLS) e só as RPCs gravam. Reaproveita `set_personal_days_off` (tudo ou nada) de
-- 20261215000000_personal_quick_actions.sql e `personal_group_of` de 20261214000000_personal_schedule.sql.

create table if not exists public.personal_vacations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Escala pessoal do período; nulo = todas as escalas pessoais da pessoa.
  group_id uuid references public.groups (id) on delete cascade,
  from_date date not null,
  to_date date not null,
  created_at timestamptz not null default now(),
  constraint personal_vacations_order check (to_date >= from_date),
  constraint personal_vacations_max_days check (to_date - from_date < 120)
);

create index if not exists personal_vacations_user_idx on public.personal_vacations (user_id, from_date);

comment on table public.personal_vacations is
  'Períodos de férias marcados pela própria pessoa na escala pessoal (P-09). Só o dono vê (V-08); gravação só pelas RPCs.';

alter table public.personal_vacations enable row level security;
revoke all on public.personal_vacations from anon, authenticated;
grant select on public.personal_vacations to authenticated;

drop policy if exists "personal_vacations: ler as minhas" on public.personal_vacations;
create policy "personal_vacations: ler as minhas" on public.personal_vacations
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Marca férias: grava o período e liga a folga nos plantões de `p_shifts`, na mesma transação (tudo ou nada).
-- Períodos da mesma pessoa não podem se sobrepor. `p_shifts` pode ser vazio (período sem plantão).
-- ---------------------------------------------------------------------------------------------
create or replace function public.mark_personal_vacation(
  p_from date, p_to date, p_group uuid default null, p_shifts text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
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
  if p_group is not null then
    perform public.personal_group_of(v_uid, p_group);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('personal_vacations:' || v_uid::text, 0));
  if exists (
    select 1 from public.personal_vacations v
     where v.user_id = v_uid and v.from_date <= p_to and v.to_date >= p_from
  ) then
    raise exception 'Esse período se sobrepõe a férias que você já marcou. Desfaça as outras antes.'
      using errcode = 'P0001';
  end if;

  insert into public.personal_vacations (user_id, group_id, from_date, to_date)
  values (v_uid, p_group, p_from, p_to)
  returning id into v_id;

  if p_shifts is not null and cardinality(p_shifts) > 0 then
    perform public.set_personal_days_off(p_shifts, true);
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Desfaz férias: tira a folga dos plantões de `p_shifts` e apaga os períodos da pessoa que cabem inteiros em
-- [p_from, p_to] na mesma escala (`p_group` nulo = todas). Devolve quantas folgas foram desfeitas.
-- ---------------------------------------------------------------------------------------------
create or replace function public.undo_personal_vacation(
  p_from date, p_to date, p_group uuid default null, p_shifts text[] default '{}'
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Escolha o primeiro e o último dia.' using errcode = 'P0001';
  end if;
  if p_group is not null then
    perform public.personal_group_of(v_uid, p_group);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('personal_vacations:' || v_uid::text, 0));
  if p_shifts is not null and cardinality(p_shifts) > 0 then
    v_count := public.set_personal_days_off(p_shifts, false);
  end if;
  delete from public.personal_vacations v
   where v.user_id = v_uid
     and v.group_id is not distinct from p_group
     and v.from_date >= p_from and v.to_date <= p_to;
  return v_count;
end;
$$;

revoke execute on function public.mark_personal_vacation(date, date, uuid, text[]) from public, anon;
revoke execute on function public.undo_personal_vacation(date, date, uuid, text[]) from public, anon;
grant execute on function public.mark_personal_vacation(date, date, uuid, text[]) to authenticated;
grant execute on function public.undo_personal_vacation(date, date, uuid, text[]) to authenticated;
