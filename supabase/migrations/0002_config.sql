-- 0002_config.sql
-- 선택 목록(설정), 운영방침 본문 컬럼, 어드민 전용 변경 함수

create table public.config_options (
  id bigint generated always as identity primary key,
  category text not null,
  code text,
  label text not null,
  sort_order int not null default 100,
  is_active boolean not null default true,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index config_options_code_key
  on public.config_options (category, code) where code is not null;

alter table public.config_options enable row level security;

-- 운영방침 본문 (이미 있는 버전은 빈 본문으로 남습니다)
alter table public.policy_versions add column body text not null default '';

-- ============ 기본 항목 ============
insert into public.config_options (category, code, label, sort_order, is_system) values
  ('song_role', 'track',       '트랙 제작',       10, false),
  ('song_role', 'arrange',     '편곡',            20, false),
  ('song_role', 'topline',     '탑라인(멜로디)',  30, false),
  ('song_role', 'lyrics',      '작사',            40, false),
  ('song_role', 'guide_vocal', '가이드 보컬',     50, false),
  ('song_role', 'mix',         '믹스',            60, false),
  ('song_role', 'mastering',   '마스터링',        70, false),
  ('song_role', 'other',       '기타',            80, false),

  ('song_status', 'idea',        '구상',    10, true),
  ('song_status', 'in_progress', '작업 중', 20, true),
  ('song_status', 'done',        '완료',    30, true),
  ('song_status', 'pitching',    '피칭 중', 40, true),
  ('song_status', 'released',    '발매',    50, true),
  ('song_status', 'on_hold',     '보류',    60, true),

  ('song_genre', null, '팝',         10, false),
  ('song_genre', null, '댄스',       20, false),
  ('song_genre', null, '힙합',       30, false),
  ('song_genre', null, 'R&B',        40, false),
  ('song_genre', null, '록·밴드',    50, false),
  ('song_genre', null, '발라드',     60, false),
  ('song_genre', null, '일렉트로닉', 70, false),
  ('song_genre', null, '기타',       80, false),

  ('sample_type', 'loop',               '루프',                10, false),
  ('sample_type', 'oneshot',            '원샷(드럼 등)',       20, false),
  ('sample_type', 'vocal_chop',         '보컬 샘플·촙',        30, false),
  ('sample_type', 'preset',             '신스 프리셋',         40, false),
  ('sample_type', 'virtual_instrument', '가상악기 라이브러리', 50, false),
  ('sample_type', 'ai_generated',       'AI 생성 소재',        60, false),
  ('sample_type', 'other',              '기타',                70, false),

  ('license_type', 'commercial_ok', '상업 이용 가능', 10, true),
  ('license_type', 'conditional',   '조건부',         20, true),
  ('license_type', 'not_allowed',   '상업 이용 불가', 30, true),
  ('license_type', 'self_made',     '직접 제작',      40, true),
  ('license_type', 'unverified',    '미확인',         50, true),

  ('sample_usage', 'original',           '원본 그대로',                  10, false),
  ('sample_usage', 'edited',             '편집(슬라이스·피치 변경)',     20, false),
  ('sample_usage', 'heavily_processed',  '크게 가공',                    30, false);

-- ============ 어드민 전용 변경 함수 ============

create or replace function public.config_add(p_category text, p_label text, p_sort int default 100)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_label text := btrim(coalesce(p_label, ''));
  v_id bigint;
begin
  if not public.is_owner() then
    raise exception 'TS: 어드민만 할 수 있습니다.';
  end if;
  if not exists (select 1 from public.config_options where category = p_category) then
    raise exception 'TS: 알 수 없는 목록입니다.';
  end if;
  if v_label = '' then
    raise exception 'TS: 이름을 입력해 주세요.';
  end if;
  if exists (
    select 1 from public.config_options
     where category = p_category and lower(btrim(label)) = lower(v_label)
  ) then
    raise exception 'TS: 같은 이름의 항목이 이미 있습니다.';
  end if;

  insert into public.config_options (category, label, sort_order)
  values (p_category, v_label, coalesce(p_sort, 100))
  returning id into v_id;

  perform public.write_log(
    'config_added', 'config_option', v_id::text,
    jsonb_build_object('category', p_category, 'label', v_label)
  );
end;
$$;

create or replace function public.config_update(
  p_id bigint, p_label text, p_sort int, p_active boolean
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old public.config_options;
  v_label text := btrim(coalesce(p_label, ''));
  v_sort int;
  v_active boolean;
begin
  if not public.is_owner() then
    raise exception 'TS: 어드민만 할 수 있습니다.';
  end if;

  select * into v_old from public.config_options where id = p_id for update;
  if not found then
    raise exception 'TS: 항목을 찾을 수 없습니다.';
  end if;
  if v_label = '' then
    raise exception 'TS: 이름을 입력해 주세요.';
  end if;
  if exists (
    select 1 from public.config_options
     where category = v_old.category and id <> p_id
       and lower(btrim(label)) = lower(v_label)
  ) then
    raise exception 'TS: 같은 이름의 항목이 이미 있습니다.';
  end if;

  v_sort := coalesce(p_sort, v_old.sort_order);
  v_active := coalesce(p_active, v_old.is_active);

  update public.config_options
     set label = v_label, sort_order = v_sort, is_active = v_active, updated_at = now()
   where id = p_id;

  perform public.write_log(
    'config_updated', 'config_option', p_id::text,
    jsonb_build_object(
      'category', v_old.category,
      'from', jsonb_build_object('label', v_old.label, 'sort', v_old.sort_order, 'active', v_old.is_active),
      'to', jsonb_build_object('label', v_label, 'sort', v_sort, 'active', v_active)
    )
  );
end;
$$;

create or replace function public.config_delete(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old public.config_options;
begin
  if not public.is_owner() then
    raise exception 'TS: 어드민만 할 수 있습니다.';
  end if;

  select * into v_old from public.config_options where id = p_id for update;
  if not found then
    raise exception 'TS: 항목을 찾을 수 없습니다.';
  end if;
  if v_old.is_system then
    raise exception 'TS: 기본 항목은 삭제할 수 없습니다. 비활성화를 사용해 주세요.';
  end if;

  begin
    delete from public.config_options where id = p_id;
  exception when foreign_key_violation then
    raise exception 'TS: 사용 기록이 있어 삭제할 수 없습니다. 비활성화를 사용해 주세요.';
  end;

  perform public.write_log(
    'config_deleted', 'config_option', p_id::text,
    jsonb_build_object('category', v_old.category, 'label', v_old.label)
  );
end;
$$;

-- ============ 운영방침 새 버전 게시 (어드민 전용) ============

create or replace function public.publish_policy(
  p_version text, p_title text, p_body text, p_items jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_version text := btrim(coalesce(p_version, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_item jsonb;
  v_type text;
  v_types text[] := '{}';
begin
  if not public.is_owner() then
    raise exception 'TS: 어드민만 할 수 있습니다.';
  end if;
  if v_version = '' then
    raise exception 'TS: 버전을 입력해 주세요.';
  end if;
  if v_title = '' then
    raise exception 'TS: 제목을 입력해 주세요.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'TS: 동의 항목이 필요합니다.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_type := v_item->>'type';
    if v_type is null or v_type !~ '^[a-z_]+$'
       or btrim(coalesce(v_item->>'text', '')) = '' then
      raise exception 'TS: 동의 항목 형식이 올바르지 않습니다.';
    end if;
    if v_type = any (v_types) then
      raise exception 'TS: 동의 항목 코드가 중복되었습니다.';
    end if;
    v_types := v_types || v_type;
  end loop;

  if exists (select 1 from public.policy_versions where version = v_version) then
    raise exception 'TS: 이미 있는 버전입니다. 새 버전 이름을 사용해 주세요.';
  end if;

  insert into public.policy_versions (version, title, body, consent_items)
  values (v_version, v_title, coalesce(p_body, ''), p_items);

  perform public.write_log(
    'policy_published', 'policy', v_version,
    jsonb_build_object('title', v_title, 'item_types', to_jsonb(v_types))
  );
end;
$$;

-- ============ 접근 권한 ============

revoke all on public.config_options from anon, authenticated;
grant select on public.config_options to authenticated;

revoke all on function public.config_add(text, text, int) from public, anon, authenticated;
revoke all on function public.config_update(bigint, text, int, boolean) from public, anon, authenticated;
revoke all on function public.config_delete(bigint) from public, anon, authenticated;
revoke all on function public.publish_policy(text, text, text, jsonb) from public, anon, authenticated;

grant execute on function public.config_add(text, text, int) to authenticated;
grant execute on function public.config_update(bigint, text, int, boolean) to authenticated;
grant execute on function public.config_delete(bigint) to authenticated;
grant execute on function public.publish_policy(text, text, text, jsonb) to authenticated;

-- 활동 중인 정식 멤버만 목록을 읽을 수 있음
create policy config_options_select on public.config_options
  for select to authenticated
  using ((select public.is_member()));
