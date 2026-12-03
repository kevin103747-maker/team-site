-- 0003_songs.sql
-- 곡, 장르/구하는 역할/레퍼런스, 참여자(초대·요청), 리더, 전용 함수

-- ============ 테이블 ============

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  status_id bigint not null references public.config_options (id),
  description text not null default '' check (char_length(description) <= 2000),
  thread_url text check (thread_url is null or (thread_url ~* '^https?://' and char_length(thread_url) <= 500)),
  leader_id uuid not null references public.profiles (id),
  created_by uuid not null references public.profiles (id),
  created_by_name text not null,
  created_by_discord_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index songs_status_idx on public.songs (status_id);
create index songs_leader_idx on public.songs (leader_id);

create table public.song_genres (
  song_id uuid not null references public.songs (id) on delete cascade,
  option_id bigint not null references public.config_options (id),
  primary key (song_id, option_id)
);

create table public.song_seeking_roles (
  song_id uuid not null references public.songs (id) on delete cascade,
  option_id bigint not null references public.config_options (id),
  primary key (song_id, option_id)
);

create table public.song_references (
  id bigint generated always as identity primary key,
  song_id uuid not null references public.songs (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  url text check (url is null or (url ~* '^https?://' and char_length(url) <= 500)),
  note text not null default '' check (char_length(note) <= 300),
  sort_order int not null default 0
);
create index song_references_song_idx on public.song_references (song_id);

-- 참여 구간 하나가 행 하나입니다. 행은 삭제하지 않고 상태만 바뀝니다.
create table public.song_members (
  id bigint generated always as identity primary key,
  song_id uuid not null references public.songs (id),
  user_id uuid not null references public.profiles (id),
  status text not null
    check (status in ('invited', 'requested', 'active', 'declined', 'withdrawn', 'left', 'removed')),
  invited_by uuid references public.profiles (id),
  request_message text not null default '' check (char_length(request_message) <= 300),
  user_display_name text not null,
  user_discord_id text,
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  ended_at timestamptz,
  updated_at timestamptz not null default now()
);
-- 한 사람이 같은 곡에 동시에 열려 있는 구간을 둘 이상 갖지 못하게 함
create unique index song_members_open_key
  on public.song_members (song_id, user_id)
  where status in ('invited', 'requested', 'active');
create index song_members_user_idx on public.song_members (user_id);
create index song_members_song_idx on public.song_members (song_id);

create table public.song_member_roles (
  member_id bigint not null references public.song_members (id),
  option_id bigint not null references public.config_options (id),
  primary key (member_id, option_id)
);

alter table public.songs enable row level security;
alter table public.song_genres enable row level security;
alter table public.song_seeking_roles enable row level security;
alter table public.song_references enable row level security;
alter table public.song_members enable row level security;
alter table public.song_member_roles enable row level security;

create trigger song_members_no_delete
  before delete on public.song_members
  for each row execute function public.prevent_modification();

-- ============ 권한 확인 함수 (RLS와 다른 함수에서 사용) ============

create or replace function public.is_song_leader(p_song uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_member() and exists (
    select 1 from public.songs s
     where s.id = p_song and s.leader_id = (select auth.uid())
  );
$$;

create or replace function public.can_manage_song(p_song uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.is_owner() or public.is_song_leader(p_song); $$;

create or replace function public.is_song_participant(p_song uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_member() and exists (
    select 1 from public.song_members m
     where m.song_id = p_song
       and m.user_id = (select auth.uid())
       and m.status = 'active'
  );
$$;

-- ============ 내부 도우미 ============

create or replace function public._check_options(
  p_category text, p_ids bigint[], p_max int, p_keep bigint[] default '{}'::bigint[]
)
returns bigint[]
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_ids bigint[];
begin
  select coalesce(array_agg(distinct x), '{}'::bigint[]) into v_ids
    from unnest(coalesce(p_ids, '{}'::bigint[])) as x;

  if coalesce(array_length(v_ids, 1), 0) > p_max then
    raise exception 'TS: 선택 가능한 개수를 넘었습니다.';
  end if;

  if exists (
    select 1 from unnest(v_ids) as x
     where not exists (
       select 1 from public.config_options o
        where o.id = x and o.category = p_category
          and (o.is_active or x = any (coalesce(p_keep, '{}'::bigint[])))
     )
  ) then
    raise exception 'TS: 사용할 수 없는 항목이 포함되어 있습니다.';
  end if;

  return v_ids;
end;
$$;

create or replace function public._check_references(p_refs jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item jsonb;
  v_out jsonb := '[]'::jsonb;
  v_t text;
  v_u text;
  v_n text;
begin
  if p_refs is null or jsonb_typeof(p_refs) <> 'array' then
    return '[]'::jsonb;
  end if;

  for v_item in select value from jsonb_array_elements(p_refs) loop
    v_t := btrim(coalesce(v_item->>'title', ''));
    v_u := btrim(coalesce(v_item->>'url', ''));
    v_n := btrim(coalesce(v_item->>'note', ''));

    if v_t = '' and v_u = '' and v_n = '' then
      continue;
    end if;
    if v_t = '' or char_length(v_t) > 100 then
      raise exception 'TS: 레퍼런스 제목은 1~100자로 입력해 주세요.';
    end if;
    if v_u <> '' and (v_u !~* '^https?://' or char_length(v_u) > 500) then
      raise exception 'TS: 레퍼런스 링크는 http:// 또는 https://로 시작해야 합니다.';
    end if;
    if char_length(v_n) > 300 then
      raise exception 'TS: 레퍼런스 메모는 300자 이내로 입력해 주세요.';
    end if;

    v_out := v_out || jsonb_build_array(
      jsonb_build_object('title', v_t, 'url', nullif(v_u, ''), 'note', v_n)
    );
  end loop;

  if jsonb_array_length(v_out) > 5 then
    raise exception 'TS: 레퍼런스는 최대 5개까지 입력할 수 있습니다.';
  end if;

  return v_out;
end;
$$;

create or replace function public._song_snapshot(p_song uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title', s.title,
    'status', (select o.label from public.config_options o where o.id = s.status_id),
    'description', s.description,
    'thread_url', s.thread_url,
    'genres', coalesce((
      select jsonb_agg(o.label order by o.sort_order, o.id)
        from public.song_genres g join public.config_options o on o.id = g.option_id
       where g.song_id = s.id), '[]'::jsonb),
    'seeking', coalesce((
      select jsonb_agg(o.label order by o.sort_order, o.id)
        from public.song_seeking_roles g join public.config_options o on o.id = g.option_id
       where g.song_id = s.id), '[]'::jsonb),
    'references', coalesce((
      select jsonb_agg(jsonb_build_object('title', r.title, 'url', r.url, 'note', r.note)
                       order by r.sort_order, r.id)
        from public.song_references r where r.song_id = s.id), '[]'::jsonb)
  )
  from public.songs s where s.id = p_song;
$$;

create or replace function public._set_member_roles(p_member bigint, p_ids bigint[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.song_member_roles where member_id = p_member;
  insert into public.song_member_roles (member_id, option_id)
  select p_member, x from unnest(coalesce(p_ids, '{}'::bigint[])) as x;
end;
$$;

create or replace function public._member_role_labels(p_member bigint)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(o.label order by o.sort_order, o.id), '[]'::jsonb)
    from public.song_member_roles r
    join public.config_options o on o.id = r.option_id
   where r.member_id = p_member;
$$;

-- ============ 곡 만들기 / 수정 ============

create or replace function public.create_song(
  p_title text, p_status_id bigint, p_description text, p_thread_url text,
  p_genre_ids bigint[], p_seeking_ids bigint[], p_references jsonb, p_role_ids bigint[]
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles;
  v_title text := btrim(coalesce(p_title, ''));
  v_desc text := btrim(coalesce(p_description, ''));
  v_url text := nullif(btrim(coalesce(p_thread_url, '')), '');
  v_genres bigint[];
  v_seeking bigint[];
  v_roles bigint[];
  v_refs jsonb;
  v_song uuid;
  v_member bigint;
begin
  if not public.is_member() then
    raise exception 'TS: 곡을 만들 권한이 없습니다.';
  end if;
  if v_title = '' or char_length(v_title) > 100 then
    raise exception 'TS: 곡 제목은 1~100자로 입력해 주세요.';
  end if;
  if char_length(v_desc) > 2000 then
    raise exception 'TS: 설명은 2000자 이내로 입력해 주세요.';
  end if;
  if v_url is not null and (v_url !~* '^https?://' or char_length(v_url) > 500) then
    raise exception 'TS: Discord 스레드 링크는 http:// 또는 https://로 시작해야 합니다.';
  end if;
  if p_status_id is null then
    raise exception 'TS: 곡 상태를 선택해 주세요.';
  end if;

  perform public._check_options('song_status', array[p_status_id], 1);
  v_genres := public._check_options('song_genre', p_genre_ids, 5);
  v_seeking := public._check_options('song_role', p_seeking_ids, 20);
  v_roles := public._check_options('song_role', p_role_ids, 20);
  v_refs := public._check_references(p_references);

  select * into v_prof from public.profiles where id = v_uid;

  insert into public.songs
    (title, status_id, description, thread_url, leader_id, created_by,
     created_by_name, created_by_discord_id)
  values
    (v_title, p_status_id, v_desc, v_url, v_uid, v_uid,
     v_prof.display_name, v_prof.discord_id)
  returning id into v_song;

  insert into public.song_genres (song_id, option_id)
  select v_song, x from unnest(v_genres) as x;
  insert into public.song_seeking_roles (song_id, option_id)
  select v_song, x from unnest(v_seeking) as x;
  insert into public.song_references (song_id, title, url, note, sort_order)
  select v_song, e.value->>'title', e.value->>'url', e.value->>'note', (e.ord - 1)::int
    from jsonb_array_elements(v_refs) with ordinality as e(value, ord);

  insert into public.song_members
    (song_id, user_id, status, user_display_name, user_discord_id, joined_at)
  values
    (v_song, v_uid, 'active', v_prof.display_name, v_prof.discord_id, now())
  returning id into v_member;
  perform public._set_member_roles(v_member, v_roles);

  perform public.write_log(
    'song_created', 'song', v_song::text,
    jsonb_build_object(
      'snapshot', public._song_snapshot(v_song),
      'leader', v_prof.display_name,
      'my_roles', public._member_role_labels(v_member)
    )
  );

  return v_song;
end;
$$;

create or replace function public.update_song(
  p_song uuid, p_title text, p_status_id bigint, p_description text, p_thread_url text,
  p_genre_ids bigint[], p_seeking_ids bigint[], p_references jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_song public.songs;
  v_title text := btrim(coalesce(p_title, ''));
  v_desc text := btrim(coalesce(p_description, ''));
  v_url text := nullif(btrim(coalesce(p_thread_url, '')), '');
  v_keep_genres bigint[];
  v_keep_seeking bigint[];
  v_genres bigint[];
  v_seeking bigint[];
  v_refs jsonb;
  v_before jsonb;
begin
  if not public.can_manage_song(p_song) then
    raise exception 'TS: 곡 정보 수정은 곡 리더나 어드민만 할 수 있습니다.';
  end if;

  select * into v_song from public.songs where id = p_song for update;
  if not found then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;

  if v_title = '' or char_length(v_title) > 100 then
    raise exception 'TS: 곡 제목은 1~100자로 입력해 주세요.';
  end if;
  if char_length(v_desc) > 2000 then
    raise exception 'TS: 설명은 2000자 이내로 입력해 주세요.';
  end if;
  if v_url is not null and (v_url !~* '^https?://' or char_length(v_url) > 500) then
    raise exception 'TS: Discord 스레드 링크는 http:// 또는 https://로 시작해야 합니다.';
  end if;
  if p_status_id is null then
    raise exception 'TS: 곡 상태를 선택해 주세요.';
  end if;

  select coalesce(array_agg(option_id), '{}'::bigint[]) into v_keep_genres
    from public.song_genres where song_id = p_song;
  select coalesce(array_agg(option_id), '{}'::bigint[]) into v_keep_seeking
    from public.song_seeking_roles where song_id = p_song;

  perform public._check_options('song_status', array[p_status_id], 1, array[v_song.status_id]);
  v_genres := public._check_options('song_genre', p_genre_ids, 5, v_keep_genres);
  v_seeking := public._check_options('song_role', p_seeking_ids, 20, v_keep_seeking);
  v_refs := public._check_references(p_references);

  v_before := public._song_snapshot(p_song);

  update public.songs
     set title = v_title, status_id = p_status_id, description = v_desc,
         thread_url = v_url, updated_at = now()
   where id = p_song;

  delete from public.song_genres where song_id = p_song;
  insert into public.song_genres (song_id, option_id)
  select p_song, x from unnest(v_genres) as x;

  delete from public.song_seeking_roles where song_id = p_song;
  insert into public.song_seeking_roles (song_id, option_id)
  select p_song, x from unnest(v_seeking) as x;

  delete from public.song_references where song_id = p_song;
  insert into public.song_references (song_id, title, url, note, sort_order)
  select p_song, e.value->>'title', e.value->>'url', e.value->>'note', (e.ord - 1)::int
    from jsonb_array_elements(v_refs) with ordinality as e(value, ord);

  perform public.write_log(
    'song_updated', 'song', p_song::text,
    jsonb_build_object('from', v_before, 'to', public._song_snapshot(p_song))
  );
end;
$$;

-- ============ 리더 변경 (현재 리더 또는 어드민) ============

create or replace function public.set_song_leader(p_song uuid, p_target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_song public.songs;
  v_was_leader boolean;
  v_old_name text;
  v_new_name text;
begin
  if not public.can_manage_song(p_song) then
    raise exception 'TS: 리더 변경은 곡 리더나 어드민만 할 수 있습니다.';
  end if;

  select * into v_song from public.songs where id = p_song for update;
  if not found then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;
  if v_song.leader_id = p_target then
    raise exception 'TS: 이미 이 곡의 리더입니다.';
  end if;

  if not exists (
    select 1
      from public.song_members m
      join public.profiles p on p.id = m.user_id
     where m.song_id = p_song and m.user_id = p_target and m.status = 'active'
       and p.status = 'active' and p.role <> 'pending'
  ) then
    raise exception 'TS: 현재 참여 중인 활동 멤버에게만 리더를 넘길 수 있습니다.';
  end if;

  v_was_leader := public.is_song_leader(p_song);
  select display_name into v_old_name from public.profiles where id = v_song.leader_id;
  select display_name into v_new_name from public.profiles where id = p_target;

  update public.songs set leader_id = p_target, updated_at = now() where id = p_song;

  perform public.write_log(
    'song_leader_changed', 'song', p_song::text,
    jsonb_build_object(
      'from_id', v_song.leader_id, 'from_name', v_old_name,
      'to_id', p_target, 'to_name', v_new_name,
      'by_owner_override', not v_was_leader
    )
  );
end;
$$;

-- ============ 초대 / 요청 / 수락 / 거절 ============

create or replace function public.invite_to_song(p_song uuid, p_target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_t public.profiles;
  v_open text;
  v_id bigint;
begin
  if not exists (select 1 from public.songs where id = p_song) then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;
  if not public.can_manage_song(p_song) then
    raise exception 'TS: 초대는 곡 리더나 어드민만 할 수 있습니다.';
  end if;

  select * into v_t from public.profiles where id = p_target;
  if not found or v_t.status <> 'active' or v_t.role = 'pending' then
    raise exception 'TS: 초대할 수 없는 대상입니다.';
  end if;

  select status into v_open from public.song_members
   where song_id = p_song and user_id = p_target
     and status in ('invited', 'requested', 'active');
  if found then
    raise exception 'TS: %', case v_open
      when 'active' then '이미 참여 중인 멤버입니다.'
      when 'invited' then '이미 초대한 멤버입니다.'
      else '이 멤버가 보낸 참여 요청이 있습니다. 요청을 승인해 주세요.'
    end;
  end if;

  insert into public.song_members
    (song_id, user_id, status, invited_by, user_display_name, user_discord_id)
  values
    (p_song, p_target, 'invited', (select auth.uid()), v_t.display_name, v_t.discord_id)
  returning id into v_id;

  perform public.write_log(
    'song_invited', 'song', p_song::text,
    jsonb_build_object('member_id', v_id, 'target_id', p_target, 'target_name', v_t.display_name)
  );
end;
$$;

create or replace function public.cancel_invite(p_member_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public.song_members;
begin
  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.status <> 'invited' then
    raise exception 'TS: 취소할 수 있는 초대가 아닙니다.';
  end if;
  if not public.can_manage_song(v_m.song_id) then
    raise exception 'TS: 초대 취소는 곡 리더나 어드민만 할 수 있습니다.';
  end if;

  update public.song_members
     set status = 'withdrawn', ended_at = now(), updated_at = now()
   where id = p_member_id;

  perform public.write_log(
    'song_invite_cancelled', 'song', v_m.song_id::text,
    jsonb_build_object('member_id', p_member_id, 'target_id', v_m.user_id, 'target_name', v_m.user_display_name)
  );
end;
$$;

create or replace function public.respond_invite(
  p_member_id bigint, p_accept boolean, p_role_ids bigint[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m public.song_members;
  v_roles bigint[];
begin
  if not public.is_member() then
    raise exception 'TS: 활동 중인 멤버만 응답할 수 있습니다.';
  end if;

  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.user_id <> v_uid or v_m.status <> 'invited' then
    raise exception 'TS: 응답할 수 있는 초대가 아닙니다.';
  end if;

  if p_accept then
    v_roles := public._check_options('song_role', p_role_ids, 20);
    update public.song_members
       set status = 'active', joined_at = now(), updated_at = now()
     where id = p_member_id;
    perform public._set_member_roles(p_member_id, v_roles);
    perform public.write_log(
      'song_invite_accepted', 'song', v_m.song_id::text,
      jsonb_build_object('member_id', p_member_id, 'roles', public._member_role_labels(p_member_id))
    );
  else
    update public.song_members
       set status = 'declined', ended_at = now(), updated_at = now()
     where id = p_member_id;
    perform public.write_log(
      'song_invite_declined', 'song', v_m.song_id::text,
      jsonb_build_object('member_id', p_member_id)
    );
  end if;
end;
$$;

create or replace function public.request_join(p_song uuid, p_role_ids bigint[], p_message text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles;
  v_open text;
  v_msg text := btrim(coalesce(p_message, ''));
  v_roles bigint[];
  v_id bigint;
begin
  if not public.is_member() then
    raise exception 'TS: 활동 중인 멤버만 요청할 수 있습니다.';
  end if;
  if not exists (select 1 from public.songs where id = p_song) then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;
  if char_length(v_msg) > 300 then
    raise exception 'TS: 메시지는 300자 이내로 입력해 주세요.';
  end if;

  select status into v_open from public.song_members
   where song_id = p_song and user_id = v_uid
     and status in ('invited', 'requested', 'active');
  if found then
    raise exception 'TS: %', case v_open
      when 'active' then '이미 참여 중인 곡입니다.'
      when 'invited' then '이미 초대가 와 있습니다. 초대를 수락해 주세요.'
      else '이미 참여 요청 중입니다.'
    end;
  end if;

  v_roles := public._check_options('song_role', p_role_ids, 20);
  select * into v_prof from public.profiles where id = v_uid;

  insert into public.song_members
    (song_id, user_id, status, request_message, user_display_name, user_discord_id)
  values
    (p_song, v_uid, 'requested', v_msg, v_prof.display_name, v_prof.discord_id)
  returning id into v_id;
  perform public._set_member_roles(v_id, v_roles);

  perform public.write_log(
    'song_join_requested', 'song', p_song::text,
    jsonb_build_object('member_id', v_id, 'roles', public._member_role_labels(v_id), 'message', v_msg)
  );
end;
$$;

create or replace function public.respond_request(p_member_id bigint, p_approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public.song_members;
  v_p public.profiles;
begin
  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.status <> 'requested' then
    raise exception 'TS: 처리할 수 있는 참여 요청이 아닙니다.';
  end if;
  if not public.can_manage_song(v_m.song_id) then
    raise exception 'TS: 참여 요청은 곡 리더나 어드민만 처리할 수 있습니다.';
  end if;

  if p_approve then
    select * into v_p from public.profiles where id = v_m.user_id;
    if not found or v_p.status <> 'active' or v_p.role = 'pending' then
      raise exception 'TS: 활동 중인 멤버가 아니라 승인할 수 없습니다.';
    end if;
    update public.song_members
       set status = 'active', joined_at = now(), updated_at = now()
     where id = p_member_id;
  else
    update public.song_members
       set status = 'declined', ended_at = now(), updated_at = now()
     where id = p_member_id;
  end if;

  perform public.write_log(
    case when p_approve then 'song_request_approved' else 'song_request_declined' end,
    'song', v_m.song_id::text,
    jsonb_build_object(
      'member_id', p_member_id, 'target_id', v_m.user_id,
      'target_name', v_m.user_display_name,
      'roles', public._member_role_labels(p_member_id)
    )
  );
end;
$$;

create or replace function public.withdraw_request(p_member_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public.song_members;
begin
  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.user_id <> (select auth.uid()) or v_m.status <> 'requested' then
    raise exception 'TS: 철회할 수 있는 요청이 아닙니다.';
  end if;

  update public.song_members
     set status = 'withdrawn', ended_at = now(), updated_at = now()
   where id = p_member_id;

  perform public.write_log(
    'song_request_withdrawn', 'song', v_m.song_id::text,
    jsonb_build_object('member_id', p_member_id)
  );
end;
$$;

-- ============ 나가기 / 제거 / 내 역할 ============

create or replace function public.leave_song(p_song uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m public.song_members;
begin
  select * into v_m from public.song_members
   where song_id = p_song and user_id = v_uid and status = 'active'
   for update;
  if not found then
    raise exception 'TS: 참여 중인 곡이 아닙니다.';
  end if;

  if exists (select 1 from public.songs where id = p_song and leader_id = v_uid)
     and not public.is_owner()
     and exists (
       select 1 from public.song_members
        where song_id = p_song and status = 'active' and user_id <> v_uid
     ) then
    raise exception 'TS: 곡 리더는 다른 참여자에게 리더를 넘긴 뒤에 나갈 수 있습니다.';
  end if;

  update public.song_members
     set status = 'left', ended_at = now(), updated_at = now()
   where id = v_m.id;

  perform public.write_log(
    'song_left', 'song', p_song::text,
    jsonb_build_object('member_id', v_m.id, 'roles', public._member_role_labels(v_m.id))
  );
end;
$$;

create or replace function public.remove_participant(p_member_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public.song_members;
begin
  if not public.is_owner() then
    raise exception 'TS: 참여자 제거는 어드민만 할 수 있습니다.';
  end if;

  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.status <> 'active' then
    raise exception 'TS: 제거할 수 있는 참여자가 아닙니다.';
  end if;
  if exists (select 1 from public.songs where id = v_m.song_id and leader_id = v_m.user_id) then
    raise exception 'TS: 곡 리더는 제거할 수 없습니다. 먼저 리더를 변경해 주세요.';
  end if;

  update public.song_members
     set status = 'removed', ended_at = now(), updated_at = now()
   where id = p_member_id;

  perform public.write_log(
    'song_member_removed', 'song', v_m.song_id::text,
    jsonb_build_object(
      'member_id', p_member_id, 'target_id', v_m.user_id,
      'target_name', v_m.user_display_name,
      'roles', public._member_role_labels(p_member_id)
    )
  );
end;
$$;

create or replace function public.set_my_roles(p_member_id bigint, p_role_ids bigint[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public.song_members;
  v_keep bigint[];
  v_roles bigint[];
  v_before jsonb;
begin
  select * into v_m from public.song_members where id = p_member_id for update;
  if not found or v_m.user_id <> (select auth.uid()) or v_m.status <> 'active' then
    raise exception 'TS: 내 참여 역할만 바꿀 수 있습니다.';
  end if;

  select coalesce(array_agg(option_id), '{}'::bigint[]) into v_keep
    from public.song_member_roles where member_id = p_member_id;
  v_roles := public._check_options('song_role', p_role_ids, 20, v_keep);

  v_before := public._member_role_labels(p_member_id);
  perform public._set_member_roles(p_member_id, v_roles);

  perform public.write_log(
    'song_roles_changed', 'song', v_m.song_id::text,
    jsonb_build_object(
      'member_id', p_member_id, 'from', v_before,
      'to', public._member_role_labels(p_member_id)
    )
  );
end;
$$;

-- ============ 접근 권한 정리 ============

revoke all on public.songs, public.song_genres, public.song_seeking_roles,
              public.song_references, public.song_members, public.song_member_roles
  from anon, authenticated;
grant select on public.songs, public.song_genres, public.song_seeking_roles,
                public.song_references, public.song_members, public.song_member_roles
  to authenticated;

revoke all on function public._check_options(text, bigint[], int, bigint[]) from public, anon, authenticated;
revoke all on function public._check_references(jsonb) from public, anon, authenticated;
revoke all on function public._song_snapshot(uuid) from public, anon, authenticated;
revoke all on function public._set_member_roles(bigint, bigint[]) from public, anon, authenticated;
revoke all on function public._member_role_labels(bigint) from public, anon, authenticated;

revoke all on function public.is_song_leader(uuid) from public, anon, authenticated;
revoke all on function public.can_manage_song(uuid) from public, anon, authenticated;
revoke all on function public.is_song_participant(uuid) from public, anon, authenticated;
revoke all on function public.create_song(text, bigint, text, text, bigint[], bigint[], jsonb, bigint[]) from public, anon, authenticated;
revoke all on function public.update_song(uuid, text, bigint, text, text, bigint[], bigint[], jsonb) from public, anon, authenticated;
revoke all on function public.set_song_leader(uuid, uuid) from public, anon, authenticated;
revoke all on function public.invite_to_song(uuid, uuid) from public, anon, authenticated;
revoke all on function public.cancel_invite(bigint) from public, anon, authenticated;
revoke all on function public.respond_invite(bigint, boolean, bigint[]) from public, anon, authenticated;
revoke all on function public.request_join(uuid, bigint[], text) from public, anon, authenticated;
revoke all on function public.respond_request(bigint, boolean) from public, anon, authenticated;
revoke all on function public.withdraw_request(bigint) from public, anon, authenticated;
revoke all on function public.leave_song(uuid) from public, anon, authenticated;
revoke all on function public.remove_participant(bigint) from public, anon, authenticated;
revoke all on function public.set_my_roles(bigint, bigint[]) from public, anon, authenticated;

grant execute on function public.is_song_leader(uuid) to authenticated;
grant execute on function public.can_manage_song(uuid) to authenticated;
grant execute on function public.is_song_participant(uuid) to authenticated;
grant execute on function public.create_song(text, bigint, text, text, bigint[], bigint[], jsonb, bigint[]) to authenticated;
grant execute on function public.update_song(uuid, text, bigint, text, text, bigint[], bigint[], jsonb) to authenticated;
grant execute on function public.set_song_leader(uuid, uuid) to authenticated;
grant execute on function public.invite_to_song(uuid, uuid) to authenticated;
grant execute on function public.cancel_invite(bigint) to authenticated;
grant execute on function public.respond_invite(bigint, boolean, bigint[]) to authenticated;
grant execute on function public.request_join(uuid, bigint[], text) to authenticated;
grant execute on function public.respond_request(bigint, boolean) to authenticated;
grant execute on function public.withdraw_request(bigint) to authenticated;
grant execute on function public.leave_song(uuid) to authenticated;
grant execute on function public.remove_participant(bigint) to authenticated;
grant execute on function public.set_my_roles(bigint, bigint[]) to authenticated;

-- ============ 읽기 규칙 (RLS) ============

-- 곡 목록과 기본정보는 활동 중인 멤버 전체
create policy songs_select on public.songs
  for select to authenticated using ((select public.is_member()));
create policy song_genres_select on public.song_genres
  for select to authenticated using ((select public.is_member()));
create policy song_seeking_roles_select on public.song_seeking_roles
  for select to authenticated using ((select public.is_member()));
create policy song_references_select on public.song_references
  for select to authenticated using ((select public.is_member()));

-- 참여 중인 사람은 모두에게 보이고, 초대·요청·지난 구간은 본인과 리더·어드민에게만 보임
create policy song_members_select on public.song_members
  for select to authenticated
  using (
    (select public.is_member())
    and (
      status = 'active'
      or user_id = (select auth.uid())
      or (select public.can_manage_song(song_id))
    )
  );

-- 참여자 역할은 위 규칙으로 볼 수 있는 참여자 행에 대해서만 보임
create policy song_member_roles_select on public.song_member_roles
  for select to authenticated
  using (
    exists (select 1 from public.song_members m where m.id = member_id)
  );
