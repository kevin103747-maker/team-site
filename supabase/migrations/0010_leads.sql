-- 0010_leads.sql : 리드 등록·열람 기록, 곡과 리드 연결
-- (리드 코드·공개 등급은 제공처 내부 관리용이라 저장하지 않음)

-- ============ 테이블 ============

create table public.leads (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 150),
  provider text check (provider is null or char_length(provider) <= 200),
  deadline_at timestamptz,
  submit_limit integer check (submit_limit is null or submit_limit between 1 and 99),
  body text not null default '' check (char_length(body) <= 20000),
  source_note text check (source_note is null or char_length(source_note) <= 500),
  checklist jsonb not null default '[]'::jsonb
    check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 10),
  tracks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(tracks) = 'array' and jsonb_array_length(tracks) <= 10),
  closed_at timestamptz,
  created_by uuid not null references public.profiles (id),
  created_by_name text not null,
  created_by_discord_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_deadline_idx on public.leads (deadline_at);
create index leads_created_idx on public.leads (created_at desc);

-- 열람 기록: (리드, 사람)당 한 줄. lead_id에 외래키를 걸지 않은 것은 의도적입니다.
-- (리드를 삭제해도 열람 기록은 남기기 위함. 이 표는 삭제할 수 없으므로 외래키가 있으면 리드 삭제가 영원히 막힙니다)
create table public.lead_views (
  lead_id bigint not null,
  user_id uuid not null references public.profiles (id) on delete restrict,
  user_display_name text not null,
  user_discord_id text,
  first_viewed_at timestamptz not null default now(),
  last_viewed_at timestamptz not null default now(),
  primary key (lead_id, user_id)
);
create index lead_views_user_idx on public.lead_views (user_id);

-- 곡과 리드 연결 (둘 다 비어 있을 수 있음: 단독 곡)
alter table public.songs
  add column lead_id bigint references public.leads (id) on delete restrict,
  add column lead_track_no integer check (lead_track_no is null or lead_track_no between 1 and 10),
  add constraint songs_lead_track_check check (lead_id is not null or lead_track_no is null);
create index songs_lead_idx on public.songs (lead_id) where lead_id is not null;

-- ============ 읽기 규칙 (쓰기는 아래 함수로만) ============

alter table public.leads enable row level security;
alter table public.lead_views enable row level security;

revoke all on public.leads, public.lead_views from anon, authenticated;
grant select on public.leads, public.lead_views to authenticated;

-- 리드: 활동 중인 멤버 전체
create policy leads_select on public.leads
  for select to authenticated using ((select public.is_member()));

-- 열람 기록: 어드민은 전체, 일반 멤버는 본인 줄만
create policy lead_views_select on public.lead_views
  for select to authenticated
  using (
    (select public.is_owner())
    or ((select public.is_member()) and user_id = (select auth.uid()))
  );

-- 열람 기록 보호: 삭제 금지, 마지막 열람 시각이 늘어나는 갱신만 허용
create or replace function public._lead_views_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'TS: 이 기록은 수정하거나 삭제할 수 없습니다.';
  end if;
  if new.lead_id <> old.lead_id
     or new.user_id <> old.user_id
     or new.user_display_name <> old.user_display_name
     or new.user_discord_id is distinct from old.user_discord_id
     or new.first_viewed_at <> old.first_viewed_at
     or new.last_viewed_at < old.last_viewed_at then
    raise exception 'TS: 이 기록은 수정하거나 삭제할 수 없습니다.';
  end if;
  return new;
end;
$$;

create trigger lead_views_guard
  before update or delete on public.lead_views
  for each row execute function public._lead_views_guard();

-- ============ 내부 도우미 ============

create or replace function public._check_lead_checklist(p_list jsonb)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v_item jsonb;
  v_t text;
  v_out jsonb := '[]'::jsonb;
begin
  if p_list is null or jsonb_typeof(p_list) <> 'array' then
    return '[]'::jsonb;
  end if;

  for v_item in select value from jsonb_array_elements(p_list) loop
    if jsonb_typeof(v_item) <> 'string' then
      raise exception 'TS: 제출 체크리스트 형식이 올바르지 않습니다.';
    end if;
    v_t := btrim(v_item #>> '{}');
    if v_t = '' then
      continue;
    end if;
    if char_length(v_t) > 200 then
      raise exception 'TS: 체크리스트 항목은 200자 이내로 입력해 주세요.';
    end if;
    v_out := v_out || jsonb_build_array(v_t);
  end loop;

  if jsonb_array_length(v_out) > 10 then
    raise exception 'TS: 체크리스트는 최대 10줄까지 입력할 수 있습니다.';
  end if;
  return v_out;
end;
$$;

-- 요청 곡 목록 검사. 빈 칸은 건너뛰고 번호를 1부터 다시 매김. p_keep: 이미 쓰고 있어 비활성이어도 허용할 장르
create or replace function public._check_lead_tracks(p_tracks jsonb, p_keep bigint[])
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item jsonb;
  v_out jsonb := '[]'::jsonb;
  v_t text;
  v_c text;
  v_g bigint[];
  v_refs jsonb;
  v_no int := 0;
begin
  if p_tracks is null or jsonb_typeof(p_tracks) <> 'array' then
    return '[]'::jsonb;
  end if;

  for v_item in select value from jsonb_array_elements(p_tracks) loop
    v_t := btrim(coalesce(v_item->>'title', ''));
    v_c := btrim(coalesce(v_item->>'concept', ''));

    if jsonb_typeof(v_item->'genre_ids') = 'array' then
      select coalesce(array_agg(g.x::bigint), '{}'::bigint[]) into v_g
        from jsonb_array_elements_text(v_item->'genre_ids') as g(x)
       where g.x ~ '^[0-9]{1,15}$';
    else
      v_g := '{}'::bigint[];
    end if;

    v_refs := public._check_references(v_item->'refs');

    if v_t = '' and v_c = '' and coalesce(array_length(v_g, 1), 0) = 0
       and jsonb_array_length(v_refs) = 0 then
      continue;
    end if;

    if v_t = '' or char_length(v_t) > 100 then
      raise exception 'TS: 요청 곡 제목은 1~100자로 입력해 주세요.';
    end if;
    if char_length(v_c) > 2000 then
      raise exception 'TS: 요청 곡 컨셉은 2000자 이내로 입력해 주세요.';
    end if;

    v_g := public._check_options('song_genre', v_g, 5, p_keep);
    v_no := v_no + 1;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'no', v_no, 'title', v_t, 'concept', v_c,
      'genre_ids', to_jsonb(v_g), 'refs', v_refs
    ));
  end loop;

  if v_no > 10 then
    raise exception 'TS: 요청 곡은 최대 10개까지 입력할 수 있습니다.';
  end if;
  return v_out;
end;
$$;

-- ============ 리드 등록 / 수정 / 종료 / 삭제 ============

create or replace function public.create_lead(
  p_title text, p_provider text, p_deadline timestamptz, p_submit_limit integer,
  p_body text, p_source_note text, p_checklist jsonb, p_tracks jsonb
)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles;
  v_title text := btrim(coalesce(p_title, ''));
  v_provider text := nullif(btrim(coalesce(p_provider, '')), '');
  v_body text := btrim(coalesce(p_body, ''));
  v_note text := nullif(btrim(coalesce(p_source_note, '')), '');
  v_check jsonb;
  v_tracks jsonb;
  v_id bigint;
begin
  if not public.is_member() then
    raise exception 'TS: 리드를 등록할 권한이 없습니다.';
  end if;
  if v_title = '' or char_length(v_title) > 150 then
    raise exception 'TS: 리드 제목은 1~150자로 입력해 주세요.';
  end if;
  if v_provider is not null and char_length(v_provider) > 200 then
    raise exception 'TS: 제공처는 200자 이내로 입력해 주세요.';
  end if;
  if p_submit_limit is not null and (p_submit_limit < 1 or p_submit_limit > 99) then
    raise exception 'TS: 제출 가능 곡 수는 1~99 사이로 입력해 주세요.';
  end if;
  if char_length(v_body) > 20000 then
    raise exception 'TS: 본문은 20000자 이내로 입력해 주세요.';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'TS: 원문 위치 메모는 500자 이내로 입력해 주세요.';
  end if;

  v_check := public._check_lead_checklist(p_checklist);
  v_tracks := public._check_lead_tracks(p_tracks, '{}'::bigint[]);

  select * into v_prof from public.profiles where id = v_uid;

  insert into public.leads
    (title, provider, deadline_at, submit_limit, body, source_note,
     checklist, tracks, created_by, created_by_name, created_by_discord_id)
  values
    (v_title, v_provider, p_deadline, p_submit_limit, v_body, v_note,
     v_check, v_tracks, v_uid, v_prof.display_name, v_prof.discord_id)
  returning id into v_id;

  perform public.write_log(
    'lead_created', 'lead', v_id::text,
    jsonb_build_object(
      'title', v_title,
      'deadline_at', p_deadline,
      'tracks', jsonb_array_length(v_tracks),
      'created_by', v_prof.display_name
    )
  );
  return v_id;
end;
$$;

create or replace function public.update_lead(
  p_lead bigint, p_title text, p_provider text, p_deadline timestamptz, p_submit_limit integer,
  p_body text, p_source_note text, p_checklist jsonb, p_tracks jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead public.leads;
  v_title text := btrim(coalesce(p_title, ''));
  v_provider text := nullif(btrim(coalesce(p_provider, '')), '');
  v_body text := btrim(coalesce(p_body, ''));
  v_note text := nullif(btrim(coalesce(p_source_note, '')), '');
  v_check jsonb;
  v_tracks jsonb;
  v_keep bigint[];
  v_changed text[];
  v_details jsonb;
begin
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;
  if not (v_lead.created_by = (select auth.uid()) or public.is_owner()) then
    raise exception 'TS: 리드 수정은 등록자나 어드민만 할 수 있습니다.';
  end if;

  if v_title = '' or char_length(v_title) > 150 then
    raise exception 'TS: 리드 제목은 1~150자로 입력해 주세요.';
  end if;
  if v_provider is not null and char_length(v_provider) > 200 then
    raise exception 'TS: 제공처는 200자 이내로 입력해 주세요.';
  end if;
  if p_submit_limit is not null and (p_submit_limit < 1 or p_submit_limit > 99) then
    raise exception 'TS: 제출 가능 곡 수는 1~99 사이로 입력해 주세요.';
  end if;
  if char_length(v_body) > 20000 then
    raise exception 'TS: 본문은 20000자 이내로 입력해 주세요.';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'TS: 원문 위치 메모는 500자 이내로 입력해 주세요.';
  end if;

  select coalesce(array_agg(distinct g.x::bigint), '{}'::bigint[]) into v_keep
    from jsonb_array_elements(v_lead.tracks) as e(value),
         jsonb_array_elements_text(e.value->'genre_ids') as g(x);

  v_check := public._check_lead_checklist(p_checklist);
  v_tracks := public._check_lead_tracks(p_tracks, v_keep);

  v_changed := array_remove(array[
    case when v_lead.title is distinct from v_title then 'title' end,
    case when v_lead.provider is distinct from v_provider then 'provider' end,
    case when v_lead.deadline_at is distinct from p_deadline then 'deadline_at' end,
    case when v_lead.submit_limit is distinct from p_submit_limit then 'submit_limit' end,
    case when v_lead.body is distinct from v_body then 'body' end,
    case when v_lead.source_note is distinct from v_note then 'source_note' end,
    case when v_lead.checklist is distinct from v_check then 'checklist' end,
    case when v_lead.tracks is distinct from v_tracks then 'tracks' end
  ]::text[], null);

  if coalesce(array_length(v_changed, 1), 0) = 0 then
    raise exception 'TS: 바뀐 내용이 없습니다.';
  end if;

  update public.leads
     set title = v_title, provider = v_provider, deadline_at = p_deadline,
         submit_limit = p_submit_limit, body = v_body, source_note = v_note,
         checklist = v_check, tracks = v_tracks, updated_at = now()
   where id = p_lead;

  v_details := jsonb_build_object('changed', to_jsonb(v_changed));
  if 'title' = any (v_changed) then
    v_details := v_details || jsonb_build_object('title_from', v_lead.title, 'title_to', v_title);
  end if;
  if 'deadline_at' = any (v_changed) then
    v_details := v_details || jsonb_build_object(
      'deadline_from', v_lead.deadline_at, 'deadline_to', p_deadline);
  end if;
  v_details := v_details || jsonb_build_object(
    'by_owner_override', v_lead.created_by <> (select auth.uid()));

  perform public.write_log('lead_updated', 'lead', p_lead::text, v_details);
end;
$$;

-- 수동 종료/재개 (마감일이 없는 리드를 끝내는 용도. 마감이 지난 리드는 화면에서 자동으로 마감 처리)
create or replace function public.set_lead_closed(p_lead bigint, p_closed boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead public.leads;
begin
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;
  if not (v_lead.created_by = (select auth.uid()) or public.is_owner()) then
    raise exception 'TS: 리드 종료는 등록자나 어드민만 할 수 있습니다.';
  end if;
  if (v_lead.closed_at is not null) = coalesce(p_closed, false) then
    raise exception 'TS: 이미 같은 상태입니다.';
  end if;

  update public.leads
     set closed_at = case when p_closed then now() else null end, updated_at = now()
   where id = p_lead;

  perform public.write_log(
    case when p_closed then 'lead_closed' else 'lead_reopened' end,
    'lead', p_lead::text,
    jsonb_build_object('title', v_lead.title)
  );
end;
$$;

-- 삭제: 어드민만, 연결된 곡이 없을 때만. 본문은 로그에 남기지 않음
create or replace function public.delete_lead(p_lead bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead public.leads;
begin
  if not public.is_owner() then
    raise exception 'TS: 리드 삭제는 어드민만 할 수 있습니다.';
  end if;

  select * into v_lead from public.leads where id = p_lead for update;
  if not found then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;
  if exists (select 1 from public.songs where lead_id = p_lead) then
    raise exception 'TS: 연결된 곡이 있어 삭제할 수 없습니다. 곡의 리드 연결을 먼저 해제해 주세요.';
  end if;

  perform public.write_log(
    'lead_deleted', 'lead', p_lead::text,
    jsonb_build_object(
      'title', v_lead.title,
      'deadline_at', v_lead.deadline_at,
      'created_by', v_lead.created_by_name,
      'created_at', v_lead.created_at,
      'track_titles', coalesce((
        select jsonb_agg(e.value->>'title')
          from jsonb_array_elements(v_lead.tracks) as e(value)), '[]'::jsonb)
    )
  );

  delete from public.leads where id = p_lead;
end;
$$;

-- ============ 열람 기록 ============

-- 처음 열람은 새 줄, 이후에는 마지막 열람 시각만 갱신. 10분 안에 다시 열면 갱신하지 않음
create or replace function public.record_lead_view(p_lead bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles;
begin
  if not public.is_member() then
    raise exception 'TS: 열람 권한이 없습니다.';
  end if;
  if not exists (select 1 from public.leads where id = p_lead) then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;

  select * into v_prof from public.profiles where id = v_uid;

  insert into public.lead_views as v
    (lead_id, user_id, user_display_name, user_discord_id)
  values
    (p_lead, v_uid, v_prof.display_name, v_prof.discord_id)
  on conflict (lead_id, user_id) do update
    set last_viewed_at = now()
    where v.last_viewed_at < now() - interval '10 minutes';
end;
$$;

-- ============ 곡과 리드 연결 ============

-- 리드와 함께 곡 만들기. 곡 생성은 기존 create_song을 그대로 사용
create or replace function public.create_song_with_lead(
  p_lead bigint, p_track_no integer,
  p_title text, p_status_id bigint, p_description text, p_thread_url text,
  p_genre_ids bigint[], p_seeking_ids bigint[], p_references jsonb, p_role_ids bigint[]
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead public.leads;
  v_song uuid;
begin
  if not public.is_member() then
    raise exception 'TS: 곡을 만들 권한이 없습니다.';
  end if;

  select * into v_lead from public.leads where id = p_lead;
  if not found then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;
  if p_track_no is not null
     and (p_track_no < 1 or p_track_no > jsonb_array_length(v_lead.tracks)) then
    raise exception 'TS: 존재하지 않는 요청 곡 번호입니다.';
  end if;

  v_song := public.create_song(
    p_title, p_status_id, p_description, p_thread_url,
    p_genre_ids, p_seeking_ids, p_references, p_role_ids
  );

  update public.songs
     set lead_id = p_lead, lead_track_no = p_track_no
   where id = v_song;

  perform public.write_log(
    'song_lead_linked', 'song', v_song::text,
    jsonb_build_object(
      'lead_id', p_lead, 'lead_title', v_lead.title,
      'track_no', p_track_no, 'at_creation', true
    )
  );
  return v_song;
end;
$$;

-- 리드 변경/연결 해제 (p_lead가 null이면 해제). 곡 리더나 어드민
create or replace function public.set_song_lead(p_song uuid, p_lead bigint, p_track_no integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_song public.songs;
  v_new public.leads;
  v_old_title text;
  v_track integer;
  v_was_leader boolean;
begin
  if not public.can_manage_song(p_song) then
    raise exception 'TS: 리드 연결은 곡 리더나 어드민만 바꿀 수 있습니다.';
  end if;

  select * into v_song from public.songs where id = p_song for update;
  if not found then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;

  if p_lead is null then
    if v_song.lead_id is null then
      raise exception 'TS: 연결된 리드가 없습니다.';
    end if;
    v_track := null;
  else
    select * into v_new from public.leads where id = p_lead;
    if not found then
      raise exception 'TS: 리드를 찾을 수 없습니다.';
    end if;
    if p_track_no is not null
       and (p_track_no < 1 or p_track_no > jsonb_array_length(v_new.tracks)) then
      raise exception 'TS: 존재하지 않는 요청 곡 번호입니다.';
    end if;
    if v_song.lead_id = p_lead and v_song.lead_track_no is not distinct from p_track_no then
      raise exception 'TS: 이미 같은 리드에 연결되어 있습니다.';
    end if;
    v_track := p_track_no;
  end if;

  v_was_leader := public.is_song_leader(p_song);
  select title into v_old_title from public.leads where id = v_song.lead_id;

  update public.songs
     set lead_id = p_lead, lead_track_no = v_track, updated_at = now()
   where id = p_song;

  perform public.write_log(
    'song_lead_changed', 'song', p_song::text,
    jsonb_build_object(
      'from_lead_id', v_song.lead_id, 'from_title', v_old_title,
      'from_track_no', v_song.lead_track_no,
      'to_lead_id', p_lead, 'to_title', v_new.title, 'to_track_no', v_track,
      'by_owner_override', not v_was_leader
    )
  );
end;
$$;

-- ============ 실행 권한 ============

revoke all on function public._lead_views_guard() from public, anon, authenticated;
revoke all on function public._check_lead_checklist(jsonb) from public, anon, authenticated;
revoke all on function public._check_lead_tracks(jsonb, bigint[]) from public, anon, authenticated;

revoke all on function public.create_lead(text, text, timestamptz, integer, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.update_lead(bigint, text, text, timestamptz, integer, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.set_lead_closed(bigint, boolean) from public, anon, authenticated;
revoke all on function public.delete_lead(bigint) from public, anon, authenticated;
revoke all on function public.record_lead_view(bigint) from public, anon, authenticated;
revoke all on function public.create_song_with_lead(bigint, integer, text, bigint, text, text, bigint[], bigint[], jsonb, bigint[]) from public, anon, authenticated;
revoke all on function public.set_song_lead(uuid, bigint, integer) from public, anon, authenticated;

grant execute on function public.create_lead(text, text, timestamptz, integer, text, text, jsonb, jsonb) to authenticated;
grant execute on function public.update_lead(bigint, text, text, timestamptz, integer, text, text, jsonb, jsonb) to authenticated;
grant execute on function public.set_lead_closed(bigint, boolean) to authenticated;
grant execute on function public.delete_lead(bigint) to authenticated;
grant execute on function public.record_lead_view(bigint) to authenticated;
grant execute on function public.create_song_with_lead(bigint, integer, text, bigint, text, text, bigint[], bigint[], jsonb, bigint[]) to authenticated;
grant execute on function public.set_song_lead(uuid, bigint, integer) to authenticated;
