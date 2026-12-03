-- 0011_pitches.sql : 피칭(외부 제출) 기록
-- 기록은 추가만 가능하고, 진행 상태는 이벤트로 쌓습니다.
-- 제출처 이름과 메모는 이 표에만 저장하고 활동 로그에는 남기지 않습니다.

-- ============ 테이블 ============

create table public.song_pitches (
  id bigint generated always as identity primary key,
  song_id uuid not null references public.songs (id) on delete restrict,
  target_name text not null check (char_length(target_name) between 1 and 200),
  submitted_on date not null,
  handler_id uuid not null references public.profiles (id) on delete restrict,
  handler_name text not null,
  handler_discord_id text,
  -- 리드 연결: 외래키를 걸지 않은 것은 의도적입니다.
  -- (이 표는 삭제할 수 없으므로 외래키가 있으면 리드 삭제가 영원히 막힙니다)
  lead_id bigint,
  version_label text check (version_label is null or char_length(version_label) <= 200),
  proof_location text check (proof_location is null or char_length(proof_location) <= 500),
  note text check (note is null or char_length(note) <= 1000),
  participants_snapshot jsonb not null default '[]'::jsonb,
  samples_snapshot jsonb not null default '[]'::jsonb,
  agreements_snapshot jsonb not null default '[]'::jsonb,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_by_name text not null,
  created_by_discord_id text,
  created_at timestamptz not null default now()
);
create index song_pitches_song_idx on public.song_pitches (song_id, id desc);

create table public.song_pitch_events (
  id bigint generated always as identity primary key,
  pitch_id bigint not null references public.song_pitches (id) on delete restrict,
  event_type text not null
    check (event_type in ('submitted', 'accepted', 'rejected', 'no_response', 'withdrawn', 'note')),
  note text check (note is null or char_length(note) <= 500),
  actor_id uuid not null references public.profiles (id) on delete restrict,
  actor_name text not null,
  actor_discord_id text,
  created_at timestamptz not null default now(),
  check (event_type <> 'note' or (note is not null and btrim(note) <> ''))
);
create index song_pitch_events_idx on public.song_pitch_events (pitch_id, id);

-- ============ 수정·삭제 차단 ============

create trigger song_pitches_immutable
  before update or delete on public.song_pitches
  for each row execute function public.prevent_modification();

create trigger song_pitch_events_immutable
  before update or delete on public.song_pitch_events
  for each row execute function public.prevent_modification();

-- ============ 읽기 규칙 (쓰기는 아래 함수로만) ============

alter table public.song_pitches enable row level security;
alter table public.song_pitch_events enable row level security;

revoke all on public.song_pitches, public.song_pitch_events from anon, authenticated;
grant select on public.song_pitches, public.song_pitch_events to authenticated;

-- 곡 참여자와 어드민만 봅니다
create policy song_pitches_select on public.song_pitches
  for select to authenticated
  using ((select public.is_owner()) or public.is_song_participant(song_id));

create policy song_pitch_events_select on public.song_pitch_events
  for select to authenticated
  using (exists (
    select 1 from public.song_pitches p
     where p.id = pitch_id
       and ((select public.is_owner()) or public.is_song_participant(p.song_id))
  ));

-- ============ 제출 시점 스냅샷 (내부용) ============

create or replace function public._pitch_participants(p_song uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', m.user_id,
        'name', m.user_display_name,
        'roles', public._member_role_labels(m.id),
        'leader', (s.leader_id = m.user_id),
        'account_active', (p.status = 'active')
      ) order by m.id
    ),
    '[]'::jsonb)
  from public.song_members m
  join public.songs s on s.id = m.song_id
  join public.profiles p on p.id = m.user_id
  where m.song_id = p_song and m.status = 'active';
$$;

-- 최신 버전 샘플 목록 (숨김 처리된 기록은 제외)
create or replace function public._pitch_samples(p_song uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'group_id', s.group_id,
        'sample_id', s.id,
        'version_no', s.version_no,
        'source_name', s.source_name
      ) order by s.group_id
    ),
    '[]'::jsonb)
  from public.song_samples s
  where s.song_id = p_song
    and s.version_no = (
      select max(x.version_no) from public.song_samples x where x.group_id = s.group_id)
    and not public.is_record_hidden('sample', s.group_id);
$$;

-- 피칭 분류 합의의 최신 버전과 확인한 사람 (숨김 처리된 기록은 제외)
create or replace function public._pitch_agreements(p_song uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'group_id', a.group_id,
        'agreement_id', a.id,
        'version_no', a.version_no,
        'title', a.title,
        'confirmed', (
          select coalesce(
                   jsonb_agg(jsonb_build_object('user_id', c.user_id, 'name', c.user_display_name)
                             order by c.id),
                   '[]'::jsonb)
            from public.song_agreement_confirms c
           where c.agreement_id = a.id)
      ) order by a.group_id
    ),
    '[]'::jsonb)
  from public.song_agreements a
  where a.song_id = p_song
    and a.category = 'pitch'
    and a.version_no = (
      select max(x.version_no) from public.song_agreements x where x.group_id = a.group_id)
    and not public.is_record_hidden('agreement', a.group_id);
$$;

-- ============ 피칭 기록 추가 ============

create or replace function public.record_pitch(
  p_song uuid, p_target text, p_submitted_on date, p_handler uuid,
  p_lead bigint, p_version_label text, p_proof text, p_note text
)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target text := btrim(coalesce(p_target, ''));
  v_label text := nullif(btrim(coalesce(p_version_label, '')), '');
  v_proof text := nullif(btrim(coalesce(p_proof, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_handler uuid := coalesce(p_handler, (select auth.uid()));
  v_me public.profiles;
  v_h public.profiles;
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'TS: 로그인이 필요합니다.';
  end if;
  if not (public.is_member() and public.has_current_consents()) then
    raise exception 'TS: 피칭을 기록할 권한이 없습니다.';
  end if;
  if not (public.is_song_participant(p_song) or public.is_owner()) then
    raise exception 'TS: 이 곡의 참여자나 어드민만 피칭을 기록할 수 있습니다.';
  end if;
  if not exists (select 1 from public.songs where id = p_song) then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;

  if v_target = '' then
    raise exception 'TS: 제출처를 입력해 주세요.';
  end if;
  if char_length(v_target) > 200 then
    raise exception 'TS: 제출처는 200자 이하로 입력해 주세요.';
  end if;
  if p_submitted_on is null then
    raise exception 'TS: 제출일을 입력해 주세요.';
  end if;
  if p_submitted_on > current_date + 1 then
    raise exception 'TS: 제출일이 너무 먼 미래입니다.';
  end if;
  if v_label is not null and char_length(v_label) > 200 then
    raise exception 'TS: 제출 버전 이름은 200자 이하로 입력해 주세요.';
  end if;
  if v_proof is not null and char_length(v_proof) > 500 then
    raise exception 'TS: 증빙 위치는 500자 이하로 입력해 주세요.';
  end if;
  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'TS: 메모는 1000자 이하로 입력해 주세요.';
  end if;

  select * into v_h from public.profiles where id = v_handler;
  if not found or v_h.status <> 'active' then
    raise exception 'TS: 진행자를 선택해 주세요.';
  end if;
  if not (
    v_h.role = 'owner'
    or exists (
      select 1 from public.song_members m
       where m.song_id = p_song and m.user_id = v_handler and m.status = 'active')
  ) then
    raise exception 'TS: 진행자는 이 곡의 참여자나 어드민이어야 합니다.';
  end if;

  if p_lead is not null
     and not exists (select 1 from public.leads where id = p_lead) then
    raise exception 'TS: 리드를 찾을 수 없습니다.';
  end if;

  perform pg_advisory_xact_lock(hashtext('pitch:' || p_song::text));
  if (select count(*) from public.song_pitches where song_id = p_song) >= 100 then
    raise exception 'TS: 한 곡에 기록할 수 있는 피칭은 100건까지입니다.';
  end if;

  select * into v_me from public.profiles where id = v_uid;

  insert into public.song_pitches
    (song_id, target_name, submitted_on, handler_id, handler_name, handler_discord_id,
     lead_id, version_label, proof_location, note,
     participants_snapshot, samples_snapshot, agreements_snapshot,
     created_by, created_by_name, created_by_discord_id)
  values
    (p_song, v_target, p_submitted_on, v_handler, v_h.display_name, v_h.discord_id,
     p_lead, v_label, v_proof, v_note,
     public._pitch_participants(p_song), public._pitch_samples(p_song),
     public._pitch_agreements(p_song),
     v_uid, v_me.display_name, v_me.discord_id)
  returning id into v_id;

  insert into public.song_pitch_events
    (pitch_id, event_type, actor_id, actor_name, actor_discord_id)
  values (v_id, 'submitted', v_uid, v_me.display_name, v_me.discord_id);

  -- 제출처 이름과 메모는 로그에 남기지 않습니다
  perform public.write_log(
    'song_pitch_recorded', 'song_pitch', v_id::text,
    jsonb_build_object(
      'song_id', p_song,
      'handler', v_h.display_name,
      'lead_id', p_lead,
      'submitted_on', p_submitted_on
    )
  );
  return v_id;
end;
$$;

-- ============ 진행 상태·메모 추가 ============

create or replace function public.add_pitch_event(p_pitch bigint, p_type text, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_p public.song_pitches;
  v_me public.profiles;
  v_cur text;
begin
  if v_uid is null then
    raise exception 'TS: 로그인이 필요합니다.';
  end if;
  if not (public.is_member() and public.has_current_consents()) then
    raise exception 'TS: 피칭 상태를 기록할 권한이 없습니다.';
  end if;

  select * into v_p from public.song_pitches where id = p_pitch;
  if not found then
    raise exception 'TS: 피칭 기록을 찾을 수 없습니다.';
  end if;
  if not (public.is_owner() or v_p.handler_id = v_uid or public.can_manage_song(v_p.song_id)) then
    raise exception 'TS: 피칭 진행자, 곡 리더, 어드민만 상태를 기록할 수 있습니다.';
  end if;

  if p_type is null
     or p_type not in ('submitted', 'accepted', 'rejected', 'no_response', 'withdrawn', 'note') then
    raise exception 'TS: 올바르지 않은 상태입니다.';
  end if;
  if p_type in ('note', 'submitted') and v_note is null then
    raise exception 'TS: 메모를 입력해 주세요.';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'TS: 메모는 500자 이하로 입력해 주세요.';
  end if;

  perform pg_advisory_xact_lock(hashtext('pitch_event:' || p_pitch::text));

  if (select count(*) from public.song_pitch_events where pitch_id = p_pitch) >= 30 then
    raise exception 'TS: 한 피칭 기록에는 이벤트를 30개까지만 남길 수 있습니다.';
  end if;

  select e.event_type into v_cur
    from public.song_pitch_events e
   where e.pitch_id = p_pitch and e.event_type <> 'note'
   order by e.id desc limit 1;
  if p_type <> 'note' and v_cur = p_type then
    raise exception 'TS: 이미 같은 상태입니다.';
  end if;

  select * into v_me from public.profiles where id = v_uid;

  insert into public.song_pitch_events
    (pitch_id, event_type, note, actor_id, actor_name, actor_discord_id)
  values (p_pitch, p_type, v_note, v_uid, v_me.display_name, v_me.discord_id);

  -- 메모에는 제출처 이름이 들어갈 수 있어 로그에는 남기지 않습니다
  perform public.write_log(
    'song_pitch_event_added', 'song_pitch', p_pitch::text,
    jsonb_build_object('song_id', v_p.song_id, 'event_type', p_type)
  );
end;
$$;

-- ============ 실행 권한 ============

revoke all on function public._pitch_participants(uuid) from public, anon, authenticated;
revoke all on function public._pitch_samples(uuid) from public, anon, authenticated;
revoke all on function public._pitch_agreements(uuid) from public, anon, authenticated;
revoke all on function public.record_pitch(uuid, text, date, uuid, bigint, text, text, text)
  from public, anon, authenticated;
revoke all on function public.add_pitch_event(bigint, text, text)
  from public, anon, authenticated;

grant execute on function public.record_pitch(uuid, text, date, uuid, bigint, text, text, text) to authenticated;
grant execute on function public.add_pitch_event(bigint, text, text) to authenticated;
