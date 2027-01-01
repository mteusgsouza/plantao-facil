-- Escala pessoal pode bater com outra escala da pessoa (P-09; pedido do usuário em 2027-01-01). Antes o banco recusava
-- criar ou mudar uma escala pessoal que se sobrepusesse a outro plantão, e quem tinha duas escalas não conseguia corrigir
-- o horário de uma por causa da outra. Agora salva sempre e o app só avisa (`computePreview`, `OverlapAlert`).
-- Não muda: `has_shift_overlap` continua valendo ao aceitar troca ou extra em grupo, marcar extra pessoal e registrar
-- troca pessoal (P-05).
-- As duas funções são as de 20261214000000_personal_schedule.sql sem a chamada a `personal_check_overlap`; as permissões
-- de execução são mantidas pelo `create or replace`.

create or replace function public.create_personal_schedule(p_name text, p_color text, p_pattern jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_color text := coalesce(p_color, 'sky');
  v_group uuid;
  v_pattern uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'Informe o nome da escala (até 80 letras).' using errcode = 'P0001';
  end if;
  if v_color not in ('teal', 'rose', 'violet', 'sky', 'lime', 'orange') then
    raise exception 'Cor inválida.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.groups g where g.kind = 'personal' and g.created_by = v_uid) >= 20 then
    raise exception 'Você já tem escalas pessoais demais. Exclua alguma que não usa mais.' using errcode = 'P0001';
  end if;
  perform public.pattern_fields(p_pattern);

  insert into public.groups (name, color, kind, invite_code, timezone, min_staff_day, min_staff_night, created_by)
  values (v_name, v_color, 'personal', null,
          coalesce((select p.timezone from public.profiles p where p.id = v_uid), 'America/Sao_Paulo'), 0, 0, v_uid)
  returning id into v_group;
  insert into public.group_members (group_id, user_id, role, on_duty) values (v_group, v_uid, 'manager', true);

  v_pattern := public.apply_pattern(v_group, v_uid, p_pattern, v_uid);
  return jsonb_build_object('groupId', v_group, 'patternId', v_pattern);
end;
$$;

create or replace function public.set_personal_schedule(p_group uuid, p_pattern jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pattern uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.personal_group_of(v_uid, p_group);
  perform public.pattern_fields(p_pattern);
  v_pattern := public.apply_pattern(p_group, v_uid, p_pattern, v_uid);
  return jsonb_build_object('groupId', p_group, 'patternId', v_pattern);
end;
$$;

-- Sem uso.
drop function if exists public.personal_check_overlap(uuid);
