-- Fase 2: gerente só de gestão (G-09). Cada vínculo tem on_duty ("faz plantão neste grupo").
-- Membro comum sempre faz plantão; só gerente pode ter on_duty = false.

alter table public.group_members add column if not exists on_duty boolean not null default true;

alter table public.group_members drop constraint if exists group_members_on_duty_manager_only;
alter table public.group_members
  add constraint group_members_on_duty_manager_only check (on_duty or role = 'manager');

comment on column public.group_members.on_duty is
  'Faz plantão neste grupo. false só é permitido para gerente ("só gestão").';

-- ---------------------------------------------------------------------------------------------
-- create_group ganha p_on_duty (no fim). Troca de assinatura: drop da antiga + create.
-- ---------------------------------------------------------------------------------------------

drop function if exists public.create_group(text, time, time, int, int, text);

create or replace function public.create_group(
  p_name text,
  p_day_start time,
  p_night_start time,
  p_min_staff_day int,
  p_min_staff_night int,
  p_color text default 'teal',
  p_on_duty boolean default true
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
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'Informe o nome do grupo (até 80 letras).' using errcode = 'P0001';
  end if;

  insert into public.groups (name, color, invite_code, day_start, night_start, min_staff_day, min_staff_night,
                             created_by)
  values (btrim(p_name), coalesce(p_color, 'teal'), public.generate_invite_code(p_name), p_day_start,
          p_night_start, p_min_staff_day, p_min_staff_night, v_uid)
  returning id into v_id;

  insert into public.group_members (group_id, user_id, role, on_duty)
  values (v_id, v_uid, 'manager', coalesce(p_on_duty, true));
  return v_id;
end;
$$;

revoke execute on function public.create_group(text, time, time, int, int, text, boolean) from public, anon;
grant execute on function public.create_group(text, time, time, int, int, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- set_my_on_duty: o gerente liga/desliga o próprio plantão no grupo.
-- ---------------------------------------------------------------------------------------------

create or replace function public.set_my_on_duty(p_group uuid, p_on_duty boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_on_duty is null then
    raise exception 'Valor inválido.' using errcode = 'P0001';
  end if;

  select m.role into v_role
    from public.group_members m
   where m.group_id = p_group and m.user_id = v_uid
   for update;
  if v_role is null then
    raise exception 'Você não é membro deste grupo.' using errcode = 'P0001';
  end if;
  if v_role <> 'manager' then
    raise exception 'Só gerentes podem deixar de fazer plantão.' using errcode = 'P0001';
  end if;

  update public.group_members set on_duty = p_on_duty where group_id = p_group and user_id = v_uid;
end;
$$;

revoke execute on function public.set_my_on_duty(uuid, boolean) from public, anon;
grant execute on function public.set_my_on_duty(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- set_member_role: rebaixar a member volta on_duty para true. (Corpo igual ao anterior + on_duty.)
-- ---------------------------------------------------------------------------------------------

create or replace function public.set_member_role(p_group uuid, p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
  v_managers int;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_role is null or p_role not in ('member', 'manager') then
    raise exception 'Papel inválido.' using errcode = 'P0001';
  end if;

  -- Trava as linhas de gerente do grupo: duas trocas simultâneas não zeram os gerentes.
  perform 1 from public.group_members m where m.group_id = p_group and m.role = 'manager' for update;

  if not exists (
    select 1 from public.group_members m
    where m.group_id = p_group and m.user_id = v_uid and m.role = 'manager'
  ) then
    raise exception 'Apenas gerentes podem mudar papéis.' using errcode = 'P0001';
  end if;

  select m.role into v_current from public.group_members m where m.group_id = p_group and m.user_id = p_user;
  if v_current is null then
    raise exception 'Essa pessoa não é membro do grupo.' using errcode = 'P0001';
  end if;

  if v_current = 'manager' and p_role = 'member' then
    select count(*) into v_managers from public.group_members m where m.group_id = p_group and m.role = 'manager';
    if v_managers <= 1 then
      raise exception 'O grupo precisa de pelo menos um gerente.' using errcode = 'P0001';
    end if;
  end if;

  update public.group_members
     set role = p_role,
         on_duty = case when p_role = 'member' then true else on_duty end
   where group_id = p_group and user_id = p_user;
end;
$$;
