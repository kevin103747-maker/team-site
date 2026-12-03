-- 0006_hide.sql : 샘플·합의 기록 숨김 (이벤트만 추가, 내용은 어드민만 열람)

-- 1) 숨김 이벤트 (숨김/해제를 모두 줄로 남김)
create table public.record_hide_events (
  id bigint generated always as identity primary key,
  song_id uuid not null references public.songs(id) on delete restrict,
  record_type text not null check (record_type in ('sample', 'agreement')),
  group_id bigint not null,
  action text not null check (action in ('hide', 'unhide')),
  reason text check (reason is null or char_length(reason) <= 200),
  actor_id uuid not null references public.profiles(id) on delete restrict,
  actor_name text not null,
  actor_discord_id text,
  created_at timestamptz not null default now()
);

create index record_hide_events_idx on public.record_hide_events (record_type, group_id, id desc);
create index record_hide_events_song_idx on public.record_hide_events (song_id);

create trigger record_hide_events_immutable
  before update or delete on public.record_hide_events
  for each row execute function public.prevent_modification();

-- 표에는 직접 접근하지 못하게 하고, 아래 함수로만 읽고 씀
alter table public.record_hide_events enable row level security;
revoke all on public.record_hide_events from anon, authenticated;

-- 2) 현재 숨김 상태 (가장 최근 이벤트 기준)
create or replace function public.is_record_hidden(p_type text, p_group bigint)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select e.action = 'hide'
       from public.record_hide_events e
      where e.record_type = p_type and e.group_id = p_group
      order by e.id desc limit 1),
    false);
$$;

-- 3) 열람 규칙 교체: 숨겨진 기록은 어드민만 본다
drop policy if exists song_samples_select on public.song_samples;
create policy song_samples_select on public.song_samples
  for select to authenticated
  using (
    public.is_owner()
    or (public.is_song_participant(song_id)
        and not public.is_record_hidden('sample', group_id))
  );

drop policy if exists song_sample_confirms_select on public.song_sample_confirms;
create policy song_sample_confirms_select on public.song_sample_confirms
  for select to authenticated
  using (exists (
    select 1 from public.song_samples s
     where s.id = sample_id
       and (public.is_owner()
            or (public.is_song_participant(s.song_id)
                and not public.is_record_hidden('sample', s.group_id)))
  ));

drop policy if exists song_agreements_select on public.song_agreements;
create policy song_agreements_select on public.song_agreements
  for select to authenticated
  using (
    public.is_owner()
    or (public.is_song_participant(song_id)
        and not public.is_record_hidden('agreement', group_id))
  );

drop policy if exists song_agreement_confirms_select on public.song_agreement_confirms;
create policy song_agreement_confirms_select on public.song_agreement_confirms
  for select to authenticated
  using (exists (
    select 1 from public.song_agreements a
     where a.id = agreement_id
       and (public.is_owner()
            or (public.is_song_participant(a.song_id)
                and not public.is_record_hidden('agreement', a.group_id)))
  ));

-- 4) 숨겨진 동안 새 버전·확인 추가 차단
create or replace function public._block_if_hidden()
returns trigger
language plpgsql security definer set search_path = public as $$
declare v_type text; v_group bigint;
begin
  if tg_table_name = 'song_samples' then
    v_type := 'sample'; v_group := new.group_id;
  elsif tg_table_name = 'song_agreements' then
    v_type := 'agreement'; v_group := new.group_id;
  elsif tg_table_name = 'song_sample_confirms' then
    v_type := 'sample';
    select group_id into v_group from public.song_samples where id = new.sample_id;
  elsif tg_table_name = 'song_agreement_confirms' then
    v_type := 'agreement';
    select group_id into v_group from public.song_agreements where id = new.agreement_id;
  end if;

  if v_group is not null and public.is_record_hidden(v_type, v_group) then
    raise exception 'TS: 숨김 처리된 기록에는 새 버전이나 확인을 추가할 수 없습니다. 먼저 숨김을 해제해 주세요.';
  end if;
  return new;
end;
$$;

create trigger song_samples_block_hidden
  before insert on public.song_samples
  for each row execute function public._block_if_hidden();
create trigger song_sample_confirms_block_hidden
  before insert on public.song_sample_confirms
  for each row execute function public._block_if_hidden();
create trigger song_agreements_block_hidden
  before insert on public.song_agreements
  for each row execute function public._block_if_hidden();
create trigger song_agreement_confirms_block_hidden
  before insert on public.song_agreement_confirms
  for each row execute function public._block_if_hidden();

-- 5) 숨기기
create or replace function public.hide_record(p_type text, p_group bigint, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_song uuid; v_name text; v_did text; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_uid is null then raise exception 'TS: 로그인이 필요합니다.'; end if;
  if not (public.is_member() and public.has_current_consents()) then
    raise exception 'TS: 숨김 처리할 권한이 없습니다.';
  end if;

  if p_type = 'sample' then
    select song_id into v_song from public.song_samples where group_id = p_group limit 1;
  elsif p_type = 'agreement' then
    select song_id into v_song from public.song_agreements where group_id = p_group limit 1;
  else
    raise exception 'TS: 숨길 수 없는 기록 종류입니다.';
  end if;
  if v_song is null then raise exception 'TS: 기록을 찾을 수 없습니다.'; end if;

  if not (public.is_song_participant(v_song) or public.is_owner()) then
    raise exception 'TS: 이 곡의 참여자만 숨김 처리할 수 있습니다.';
  end if;
  if v_reason is not null and char_length(v_reason) > 200 then
    raise exception 'TS: 사유는 200자 이하로 입력해 주세요.';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_type || ':' || p_group::text));
  if public.is_record_hidden(p_type, p_group) then
    raise exception 'TS: 이미 숨김 처리된 기록입니다.';
  end if;

  select display_name, discord_id into v_name, v_did from public.profiles where id = v_uid;

  insert into public.record_hide_events
    (song_id, record_type, group_id, action, reason, actor_id, actor_name, actor_discord_id)
  values (v_song, p_type, p_group, 'hide', v_reason, v_uid, coalesce(v_name, '알 수 없음'), v_did);

  perform public.write_log('record_hidden', 'song_record', p_type || ':' || p_group::text,
    jsonb_build_object('song_id', v_song, 'record_type', p_type,
                       'group_id', p_group, 'reason', v_reason));
end;
$$;

-- 6) 숨김 해제 (숨긴 본인 또는 어드민)
create or replace function public.unhide_record(p_type text, p_group bigint)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_song uuid; v_hider uuid; v_name text; v_did text;
begin
  if v_uid is null then raise exception 'TS: 로그인이 필요합니다.'; end if;
  if not (public.is_member() and public.has_current_consents()) then
    raise exception 'TS: 숨김을 해제할 권한이 없습니다.';
  end if;

  if p_type = 'sample' then
    select song_id into v_song from public.song_samples where group_id = p_group limit 1;
  elsif p_type = 'agreement' then
    select song_id into v_song from public.song_agreements where group_id = p_group limit 1;
  else
    raise exception 'TS: 알 수 없는 기록 종류입니다.';
  end if;
  if v_song is null then raise exception 'TS: 기록을 찾을 수 없습니다.'; end if;

  perform pg_advisory_xact_lock(hashtext(p_type || ':' || p_group::text));
  if not public.is_record_hidden(p_type, p_group) then
    raise exception 'TS: 숨김 상태가 아닙니다.';
  end if;

  select actor_id into v_hider from public.record_hide_events
   where record_type = p_type and group_id = p_group and action = 'hide'
   order by id desc limit 1;

  if not (public.is_owner() or v_hider = v_uid) then
    raise exception 'TS: 숨긴 본인이나 어드민만 숨김을 해제할 수 있습니다.';
  end if;

  select display_name, discord_id into v_name, v_did from public.profiles where id = v_uid;

  insert into public.record_hide_events
    (song_id, record_type, group_id, action, actor_id, actor_name, actor_discord_id)
  values (v_song, p_type, p_group, 'unhide', v_uid, coalesce(v_name, '알 수 없음'), v_did);

  perform public.write_log('record_unhidden', 'song_record', p_type || ':' || p_group::text,
    jsonb_build_object('song_id', v_song, 'record_type', p_type, 'group_id', p_group));
end;
$$;

-- 7) 자리표시용 목록 (참여자·어드민이 현재 숨겨진 기록의 숨긴 사람과 시각을 봄)
create or replace function public.list_hidden_records(p_song uuid)
returns table (
  rec_type text, rec_group bigint, by_user uuid, by_name text, at_time timestamptz, why text
)
language sql stable security definer set search_path = public as $$
  select e.record_type, e.group_id, e.actor_id, e.actor_name, e.created_at, e.reason
    from public.record_hide_events e
   where e.song_id = p_song
     and (public.is_song_participant(p_song) or public.is_owner())
     and e.action = 'hide'
     and e.id = (select max(x.id) from public.record_hide_events x
                  where x.record_type = e.record_type and x.group_id = e.group_id);
$$;

-- 8) 실행 권한
revoke execute on function public.is_record_hidden(text,bigint) from public, anon;
revoke execute on function public.hide_record(text,bigint,text) from public, anon;
revoke execute on function public.unhide_record(text,bigint) from public, anon;
revoke execute on function public.list_hidden_records(uuid) from public, anon;
grant execute on function public.is_record_hidden(text,bigint) to authenticated;
grant execute on function public.hide_record(text,bigint,text) to authenticated;
grant execute on function public.unhide_record(text,bigint) to authenticated;
grant execute on function public.list_hidden_records(uuid) to authenticated;
