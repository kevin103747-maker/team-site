-- 0001_foundation.sql
-- 멤버, 정책 버전과 동의, 활동 로그, 권한 함수

-- ============ 테이블 ============

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  discord_id text,
  display_name text not null default '이름 없음',
  avatar_url text,
  role text not null default 'pending'
    check (role in ('owner', 'manager', 'member', 'pending')),
  status text not null default 'active'
    check (status in ('active', 'inactive', 'rejected')),
  created_at timestamptz not null default now(),
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);
create unique index profiles_discord_id_key
  on public.profiles (discord_id) where discord_id is not null;

create table public.policy_versions (
  version text primary key,
  title text not null,
  consent_items jsonb not null,
  created_at timestamptz not null default now()
);

create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete restrict,
  policy_version text not null references public.policy_versions (version),
  consent_type text not null,
  agreed_at timestamptz not null default now(),
  user_display_name text not null,
  user_discord_id text,
  unique (user_id, policy_version, consent_type)
);

create table public.activity_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_name text,
  actor_discord_id text,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb
);

alter table public.profiles enable row level security;
alter table public.policy_versions enable row level security;
alter table public.consents enable row level security;
alter table public.activity_log enable row level security;

-- ============ 수정/삭제 방지 트리거 ============

create or replace function public.prevent_modification()
returns trigger
language plpgsql
as $$
begin
  raise exception 'TS: 이 기록은 수정하거나 삭제할 수 없습니다.';
end;
$$;

create trigger policy_versions_immutable
  before update or delete on public.policy_versions
  for each row execute function public.prevent_modification();
create trigger consents_immutable
  before update or delete on public.consents
  for each row execute function public.prevent_modification();
create trigger activity_log_immutable
  before update or delete on public.activity_log
  for each row execute function public.prevent_modification();

-- ============ 권한 확인 함수 (RLS에서 사용) ============

create or replace function public.auth_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case when p.status = 'active' then p.role else 'pending' end
       from public.profiles p
      where p.id = (select auth.uid())),
    'pending'
  );
$$;

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.auth_role() in ('member', 'manager', 'owner'); $$;

create or replace function public.is_manager()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.auth_role() in ('manager', 'owner'); $$;

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.auth_role() = 'owner'; $$;

-- ============ 동의 확인 함수 ============

-- 내부용: 특정 사용자가 현재 버전의 모든 동의 항목에 동의했는지
create or replace function public._user_has_consents(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  with cur as (
    select version, consent_items
      from public.policy_versions
     order by created_at desc
     limit 1
  ),
  need as (
    select distinct item->>'type' as t
      from cur, jsonb_array_elements(cur.consent_items) as item
  )
  select exists (select 1 from cur)
     and not exists (
       select 1 from need n
        where not exists (
          select 1 from public.consents c, cur
           where c.user_id = p_user
             and c.policy_version = cur.version
             and c.consent_type = n.t
        )
     );
$$;

-- 화면용: 지금 로그인한 사용자가 동의를 마쳤는지
create or replace function public.has_current_consents()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public._user_has_consents((select auth.uid())); $$;

-- ============ 활동 로그 기록 함수 (내부용) ============

create or replace function public.write_log(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  v_discord text;
begin
  select display_name, discord_id into v_name, v_discord
    from public.profiles where id = (select auth.uid());

  insert into public.activity_log
    (actor_id, actor_name, actor_discord_id, action, target_type, target_id, details)
  values
    ((select auth.uid()), v_name, v_discord, p_action, p_target_type,
     p_target_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

-- ============ 가입 시 프로필 자동 생성 ============

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text;
  v_discord text;
begin
  v_discord := coalesce(meta->>'provider_id', meta->>'sub');
  v_name := coalesce(
    nullif(meta->'custom_claims'->>'global_name', ''),
    nullif(meta->>'full_name', ''),
    nullif(meta->>'name', ''),
    '이름 없음'
  );

  insert into public.profiles (id, discord_id, display_name, avatar_url)
  values (new.id, v_discord, v_name, meta->>'avatar_url')
  on conflict do nothing;

  insert into public.activity_log
    (actor_id, actor_name, actor_discord_id, action, target_type, target_id)
  values (new.id, v_name, v_discord, 'signup', 'profile', new.id::text);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이미 로그인해 본 계정(테스트 계정)의 프로필 보충
insert into public.profiles (id, discord_id, display_name, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'provider_id', u.raw_user_meta_data->>'sub'),
  coalesce(
    nullif(u.raw_user_meta_data->'custom_claims'->>'global_name', ''),
    nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(u.raw_user_meta_data->>'name', ''),
    '이름 없음'
  ),
  u.raw_user_meta_data->>'avatar_url'
from auth.users u
on conflict do nothing;

-- ============ 동의 저장 ============

create or replace function public.accept_consents(p_version text, p_types text[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles;
  v_cur text;
  v_items jsonb;
  v_type text;
begin
  if v_uid is null then
    raise exception 'TS: 로그인이 필요합니다.';
  end if;

  select * into v_prof from public.profiles where id = v_uid;
  if not found then
    raise exception 'TS: 계정 정보가 없습니다. 운영진에게 문의해 주세요.';
  end if;
  if v_prof.status <> 'active' then
    raise exception 'TS: 동의를 진행할 수 없는 계정 상태입니다.';
  end if;

  select version, consent_items into v_cur, v_items
    from public.policy_versions
   order by created_at desc
   limit 1;

  if v_cur is null or v_cur <> p_version then
    raise exception 'TS: 동의 문서가 갱신되었습니다. 페이지를 새로고침해 주세요.';
  end if;

  for v_type in
    select distinct item->>'type' from jsonb_array_elements(v_items) as item
  loop
    if not (v_type = any (coalesce(p_types, '{}'::text[]))) then
      raise exception 'TS: 모든 항목에 동의해야 합니다.';
    end if;
  end loop;

  insert into public.consents
    (user_id, policy_version, consent_type, user_display_name, user_discord_id)
  select v_uid, v_cur, t.ty, v_prof.display_name, v_prof.discord_id
    from (
      select distinct item->>'type' as ty
        from jsonb_array_elements(v_items) as item
    ) t
  on conflict do nothing;

  perform public.write_log(
    'consent_accepted', 'policy', v_cur, jsonb_build_object('types', p_types)
  );
end;
$$;

-- ============ 승인 / 거절 (관리자 이상) ============

create or replace function public.approve_member(p_target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_t public.profiles;
begin
  if not public.is_manager() then
    raise exception 'TS: 승인 권한이 없습니다.';
  end if;

  select * into v_t from public.profiles where id = p_target for update;
  if not found then
    raise exception 'TS: 대상을 찾을 수 없습니다.';
  end if;
  if v_t.role <> 'pending' then
    raise exception 'TS: 승인 대기 상태가 아닙니다.';
  end if;
  if not public._user_has_consents(p_target) then
    raise exception 'TS: 아직 동의를 완료하지 않은 사용자입니다.';
  end if;

  update public.profiles
     set role = 'member', status = 'active',
         approved_by = (select auth.uid()), approved_at = now(), updated_at = now()
   where id = p_target;

  perform public.write_log(
    'member_approved', 'profile', p_target::text,
    jsonb_build_object('name', v_t.display_name, 'discord_id', v_t.discord_id)
  );
end;
$$;

create or replace function public.reject_member(p_target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_t public.profiles;
begin
  if not public.is_manager() then
    raise exception 'TS: 거절 권한이 없습니다.';
  end if;

  select * into v_t from public.profiles where id = p_target for update;
  if not found then
    raise exception 'TS: 대상을 찾을 수 없습니다.';
  end if;
  if v_t.role <> 'pending' then
    raise exception 'TS: 승인 대기 상태가 아닙니다.';
  end if;

  update public.profiles
     set status = 'rejected', updated_at = now()
   where id = p_target;

  perform public.write_log(
    'member_rejected', 'profile', p_target::text,
    jsonb_build_object('name', v_t.display_name, 'discord_id', v_t.discord_id)
  );
end;
$$;

-- ============ 권한 / 상태 변경 (어드민 전용) ============

create or replace function public.set_member_role(p_target uuid, p_role text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_t public.profiles;
begin
  if not public.is_owner() then
    raise exception 'TS: 권한 변경은 어드민만 할 수 있습니다.';
  end if;
  if p_role not in ('member', 'manager') then
    raise exception 'TS: 변경할 수 없는 권한입니다.';
  end if;

  select * into v_t from public.profiles where id = p_target for update;
  if not found then
    raise exception 'TS: 대상을 찾을 수 없습니다.';
  end if;
  if v_t.role not in ('member', 'manager') then
    raise exception 'TS: 이 대상의 권한은 여기서 변경할 수 없습니다.';
  end if;

  update public.profiles
     set role = p_role, updated_at = now()
   where id = p_target;

  perform public.write_log(
    'role_changed', 'profile', p_target::text,
    jsonb_build_object('name', v_t.display_name, 'from', v_t.role, 'to', p_role)
  );
end;
$$;

create or replace function public.set_member_status(p_target uuid, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_t public.profiles;
begin
  if not public.is_owner() then
    raise exception 'TS: 상태 변경은 어드민만 할 수 있습니다.';
  end if;
  if p_status not in ('active', 'inactive') then
    raise exception 'TS: 변경할 수 없는 상태입니다.';
  end if;

  select * into v_t from public.profiles where id = p_target for update;
  if not found then
    raise exception 'TS: 대상을 찾을 수 없습니다.';
  end if;
  if v_t.role not in ('member', 'manager') then
    raise exception 'TS: 이 대상의 상태는 여기서 변경할 수 없습니다.';
  end if;

  update public.profiles
     set status = p_status, updated_at = now()
   where id = p_target;

  perform public.write_log(
    'status_changed', 'profile', p_target::text,
    jsonb_build_object('name', v_t.display_name, 'from', v_t.status, 'to', p_status)
  );
end;
$$;

-- ============ 접근 권한 정리 (중요) ============

-- 테이블: 로그인한 사용자는 읽기만 (쓰기는 위 함수로만)
revoke all on public.profiles, public.policy_versions,
              public.consents, public.activity_log
  from anon, authenticated;
grant select on public.profiles, public.policy_versions,
                public.consents, public.activity_log
  to authenticated;

-- 함수: 기본적으로 누구나 실행할 수 있으므로 모두 닫고, 필요한 것만 연다
revoke all on function public.prevent_modification() from public, anon, authenticated;
revoke all on function public.write_log(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public._user_has_consents(uuid) from public, anon, authenticated;

revoke all on function public.auth_role() from public, anon, authenticated;
revoke all on function public.is_member() from public, anon, authenticated;
revoke all on function public.is_manager() from public, anon, authenticated;
revoke all on function public.is_owner() from public, anon, authenticated;
revoke all on function public.has_current_consents() from public, anon, authenticated;
revoke all on function public.accept_consents(text, text[]) from public, anon, authenticated;
revoke all on function public.approve_member(uuid) from public, anon, authenticated;
revoke all on function public.reject_member(uuid) from public, anon, authenticated;
revoke all on function public.set_member_role(uuid, text) from public, anon, authenticated;
revoke all on function public.set_member_status(uuid, text) from public, anon, authenticated;

grant execute on function public.auth_role() to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.has_current_consents() to authenticated;
grant execute on function public.accept_consents(text, text[]) to authenticated;
grant execute on function public.approve_member(uuid) to authenticated;
grant execute on function public.reject_member(uuid) to authenticated;
grant execute on function public.set_member_role(uuid, text) to authenticated;
grant execute on function public.set_member_status(uuid, text) to authenticated;

-- ============ 읽기 규칙 (RLS) ============

-- 본인 행은 항상, 관리자 이상은 전체, 멤버는 활동 중인 정식 멤버만
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_manager())
    or ((select public.is_member()) and status = 'active' and role <> 'pending')
  );

-- 로그인한 사람은 누구나 동의 문서를 읽을 수 있음
create policy policy_versions_select on public.policy_versions
  for select to authenticated
  using (true);

-- 동의 기록은 본인 또는 관리자 이상만
create policy consents_select on public.consents
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_manager()));

-- 활동 로그는 어드민만
create policy activity_log_select on public.activity_log
  for select to authenticated
  using ((select public.is_owner()));

-- ============ 동의 문서 (개발용 초안 버전) ============

insert into public.policy_versions (version, title, consent_items)
values (
  'v0.2-draft',
  '운영방침 v0.2 (초안)',
  $json$[
    {"type": "confidentiality",
     "text": "리드, 미공개 작업물, 상대방의 연락처와 피드백을 팀 밖에 공유하지 않겠습니다. 이 의무는 휴식과 활동 종료 후에도 이어진다는 점에 동의합니다. (운영방침 12조)"},
    {"type": "records",
     "text": "곡 관련 기록, 동의 기록, 리드 열람 기록(열람자 닉네임 워터마크 표시 포함)이 저장되며, 퇴장 후에도 기록 보존을 위해 닉네임과 Discord ID가 유지된다는 점에 동의합니다. (운영방침 06조)"}
  ]$json$::jsonb
);
