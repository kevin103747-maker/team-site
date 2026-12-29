-- 0013_song_delete.sql : 곡 삭제 (목록에서 숨김)
-- 곡과 딸린 기록은 지우지 않고 삭제 표시만 합니다.
-- 삭제된 곡은 읽기 규칙에서 모두에게 보이지 않고,
-- 어드민은 deleted_songs()로 보고 restore_song()으로 복원합니다.

-- ============ 삭제 표시 칸 ============

alter table public.songs
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.profiles (id) on delete restrict,
  add column deleted_by_name text,
  add column delete_reason text
    check (delete_reason is null or char_length(delete_reason) <= 200),
  add constraint songs_deleted_check
    check ((deleted_at is null) = (deleted_by is null));

-- ============ 읽기 규칙: 삭제된 곡은 보이지 않음 ============

drop policy if exists songs_select on public.songs;
create policy songs_select on public.songs
  for select to authenticated
  using ((select public.is_member()) and deleted_at is null);

-- ============ 삭제된 곡 보호 ============

-- 삭제된 곡 수정 금지 (삭제 또는 복원하는 갱신은 허용)
create or replace function public._songs_deleted_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.deleted_at is not null and new.deleted_at is not null then
    raise exception 'TS: 삭제된 곡은 수정할 수 없습니다. 먼저 복원해 주세요.';
  end if;
  return new;
end;
$$;

create trigger songs_deleted_guard
  before update on public.songs
  for each row execute function public._songs_deleted_guard();

-- 삭제된 곡에 참여·샘플·합의·피칭 기록 추가 금지
create or replace function public._block_if_song_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.songs s
     where s.id = new.song_id and s.deleted_at is not null
  ) then
    raise exception 'TS: 삭제된 곡에는 기록을 추가할 수 없습니다.';
  end if;
  return new;
end;
$$;

create trigger song_members_block_deleted
  before insert on public.song_members
  for each row execute function public._block_if_song_deleted();
create trigger song_samples_block_deleted
  before insert on public.song_samples
  for each row execute function public._block_if_song_deleted();
create trigger song_agreements_block_deleted
  before insert on public.song_agreements
  for each row execute function public._block_if_song_deleted();
create trigger song_pitches_block_deleted
  before insert on public.song_pitches
  for each row execute function public._block_if_song_deleted();

-- ============ 삭제 ============

-- 곡 리더나 어드민. 기록이 있거나 다른 참여자가 있으면 어드민만.
create or replace function public.delete_song(p_song uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_me public.profiles;
  v_song public.songs;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_records bigint;
  v_others bigint;
begin
  if v_uid is null then
    raise exception 'TS: 로그인이 필요합니다.';
  end if;
  if not public.is_member() then
    raise exception 'TS: 곡을 삭제할 권한이 없습니다.';
  end if;
  if v_reason is not null and char_length(v_reason) > 200 then
    raise exception 'TS: 삭제 사유는 200자 이내로 입력해 주세요.';
  end if;

  select * into v_song from public.songs where id = p_song for update;
  if not found or v_song.deleted_at is not null then
    raise exception 'TS: 곡을 찾을 수 없습니다.';
  end if;
  if not public.can_manage_song(p_song) then
    raise exception 'TS: 곡 삭제는 곡 리더나 어드민만 할 수 있습니다.';
  end if;

  select (select count(*) from public.song_samples where song_id = p_song)
       + (select count(*) from public.song_agreements where song_id = p_song)
       + (select count(*) from public.song_pitches where song_id = p_song)
    into v_records;

  select count(*) into v_others
    from public.song_members m
   where m.song_id = p_song and m.status = 'active'
     and m.user_id <> v_song.leader_id;

  if not public.is_owner() and (v_records > 0 or v_others > 0) then
    raise exception 'TS: 샘플·합의·피칭 기록이 있거나 다른 참여자가 있는 곡은 어드민만 삭제할 수 있습니다.';
  end if;

  select * into v_me from public.profiles where id = v_uid;

  update public.songs
     set deleted_at = now(), deleted_by = v_uid, deleted_by_name = v_me.display_name,
         delete_reason = v_reason, lead_id = null, lead_track_no = null,
         updated_at = now()
   where id = p_song;

  perform public.write_log(
    'song_deleted', 'song', p_song::text,
    jsonb_build_object(
      'title', v_song.title,
      'reason', v_reason,
      'from_lead_id', v_song.lead_id,
      'from_track_no', v_song.lead_track_no,
      'records', v_records,
      'other_active_members', v_others,
      'by_owner_override', not public.is_song_leader(p_song)
    )
  );
end;
$$;

-- ============ 복원 (어드민) ============

create or replace function public.restore_song(p_song uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_song public.songs;
begin
  if not public.is_owner() then
    raise exception 'TS: 곡 복원은 어드민만 할 수 있습니다.';
  end if;

  select * into v_song from public.songs where id = p_song for update;
  if not found or v_song.deleted_at is null then
    raise exception 'TS: 복원할 수 있는 곡이 아닙니다.';
  end if;

  update public.songs
     set deleted_at = null, deleted_by = null, deleted_by_name = null,
         delete_reason = null, updated_at = now()
   where id = p_song;

  perform public.write_log(
    'song_restored', 'song', p_song::text,
    jsonb_build_object('title', v_song.title, 'deleted_at', v_song.deleted_at)
  );
end;
$$;

-- ============ 어드민용 조회 ============

create or replace function public.deleted_songs()
returns table (
  id uuid, title text, leader_name text, deleted_at timestamptz,
  deleted_by_name text, delete_reason text
)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.title, p.display_name, s.deleted_at, s.deleted_by_name, s.delete_reason
    from public.songs s
    left join public.profiles p on p.id = s.leader_id
   where public.is_owner() and s.deleted_at is not null
   order by s.deleted_at desc
   limit 200;
$$;

-- 내보내기용: 삭제된 곡까지 모두 (어드민 전용)
create or replace function public.export_songs()
returns setof public.songs
language sql stable security definer set search_path = ''
as $$
  select s.* from public.songs s where public.is_owner();
$$;

-- ============ 실행 권한 ============

revoke all on function public._songs_deleted_guard() from public, anon, authenticated;
revoke all on function public._block_if_song_deleted() from public, anon, authenticated;
revoke all on function public.delete_song(uuid, text) from public, anon, authenticated;
revoke all on function public.restore_song(uuid) from public, anon, authenticated;
revoke all on function public.deleted_songs() from public, anon, authenticated;
revoke all on function public.export_songs() from public, anon, authenticated;

grant execute on function public.delete_song(uuid, text) to authenticated;
grant execute on function public.restore_song(uuid) to authenticated;
grant execute on function public.deleted_songs() to authenticated;
grant execute on function public.export_songs() to authenticated;
