-- 0014_deleted_song_freeze.sql : 삭제된 곡의 확인·피칭 기록 동결
-- 0013은 새 참여·샘플·합의·피칭 행만 막았습니다.
-- 이 파일은 샘플 확인, 합의 확인, 피칭 진행 기록도 삭제된 곡에서는 막습니다.
-- 읽기 규칙과 기존 함수는 바꾸지 않습니다. (여러 번 실행해도 안전)

create or replace function public._block_child_if_song_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_song uuid;
begin
  if tg_table_name = 'song_sample_confirms' then
    select s.song_id into v_song
      from public.song_samples s where s.id = new.sample_id;
  elsif tg_table_name = 'song_agreement_confirms' then
    select a.song_id into v_song
      from public.song_agreements a where a.id = new.agreement_id;
  elsif tg_table_name = 'song_pitch_events' then
    select p.song_id into v_song
      from public.song_pitches p where p.id = new.pitch_id;
  end if;

  if v_song is not null and exists (
    select 1 from public.songs s
     where s.id = v_song and s.deleted_at is not null
  ) then
    raise exception 'TS: 삭제된 곡에는 확인이나 기록을 남길 수 없습니다. 먼저 복원해 주세요.';
  end if;
  return new;
end;
$$;

create or replace trigger song_sample_confirms_block_deleted
  before insert on public.song_sample_confirms
  for each row execute function public._block_child_if_song_deleted();

create or replace trigger song_agreement_confirms_block_deleted
  before insert on public.song_agreement_confirms
  for each row execute function public._block_child_if_song_deleted();

create or replace trigger song_pitch_events_block_deleted
  before insert on public.song_pitch_events
  for each row execute function public._block_child_if_song_deleted();

revoke all on function public._block_child_if_song_deleted()
  from public, anon, authenticated;
