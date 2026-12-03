-- 0009_inactive.sql : 비활성 멤버 처리

-- 1) 비활성(또는 활동 중이 아닌) 계정 id 목록. 이름 등 다른 정보는 주지 않음
create or replace function public.inactive_user_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
    from public.profiles p
   where public.is_member()
     and p.status <> 'active';
$$;

revoke all on function public.inactive_user_ids() from public, anon, authenticated;
grant execute on function public.inactive_user_ids() to authenticated;

-- 2) 곡 나가기: 리더가 나갈 수 있는지 볼 때 비활성 멤버는 "남은 참여자"로 세지 않음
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
       select 1
         from public.song_members m
         join public.profiles p on p.id = m.user_id
        where m.song_id = p_song
          and m.status = 'active'
          and m.user_id <> v_uid
          and p.status = 'active'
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
