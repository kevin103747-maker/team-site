-- 0012_profile_privacy.sql
-- 멤버 정보 공개 범위 축소(닉네임 목록만), 로그인 시 닉네임 갱신

-- ============ 1) profiles 직접 읽기: 본인 + 관리자 이상만 ============
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_manager())
  );

-- ============ 2) 멤버용 닉네임 목록 (Discord ID 등은 포함하지 않음) ============
create or replace function public.member_directory()
returns table (id uuid, display_name text, role text, status text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.role, p.status
    from public.profiles p
   where public.is_member()
     and p.status = 'active'
     and p.role <> 'pending'
   order by p.display_name, p.id;
$$;

-- ============ 3) 로그인 때 Discord 닉네임 반영 ============
create or replace function public.refresh_my_profile()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_meta jsonb;
  v_name text;
  v_old text;
begin
  if v_uid is null then
    return;
  end if;

  select raw_user_meta_data into v_meta from auth.users where id = v_uid;
  select display_name into v_old from public.profiles where id = v_uid;
  if v_meta is null or v_old is null then
    return;
  end if;

  v_name := left(
    coalesce(
      nullif(v_meta->'custom_claims'->>'global_name', ''),
      nullif(v_meta->>'full_name', ''),
      nullif(v_meta->>'name', '')
    ),
    50
  );

  -- 이름을 알 수 없으면 기존 이름을 '이름 없음'으로 덮어쓰지 않음
  if v_name is null or v_name = v_old then
    return;
  end if;

  update public.profiles
     set display_name = v_name, updated_at = now()
   where id = v_uid;

  perform public.write_log(
    'name_changed', 'profile', v_uid::text,
    jsonb_build_object('from', v_old, 'to', v_name)
  );
end;
$$;

-- ============ 권한 ============
revoke all on function public.member_directory() from public, anon, authenticated;
revoke all on function public.refresh_my_profile() from public, anon, authenticated;
grant execute on function public.member_directory() to authenticated;
grant execute on function public.refresh_my_profile() to authenticated;
