-- 0008_consent_guard.sql : 권한 판정에 "현재 운영방침 동의" 조건을 추가

create or replace function public.auth_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case
              when p.status = 'active'
               and public._user_has_consents(p.id)
              then p.role
              else 'pending'
            end
       from public.profiles p
      where p.id = (select auth.uid())),
    'pending'
  );
$$;

-- 되돌리기가 필요하면 0001의 auth_role 정의(동의 조건 없는 버전)로 다시 덮어쓰면 됩니다.
