-- 0007_export.sql : 데이터 내보내기 지원 (어드민 전용)

-- 1) 숨김 이벤트 전체 읽기 (표는 직접 접근이 막혀 있어 함수로만 읽음)
create or replace function public.export_hide_events()
returns setof public.record_hide_events
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then
    raise exception 'TS: 내보내기는 어드민만 할 수 있습니다.';
  end if;
  return query select * from public.record_hide_events order by id;
end;
$$;

-- 2) 내보내기 사실을 활동 로그에 기록 (파일 해시 포함)
create or replace function public.log_export(
  p_format text, p_scope text, p_sha256 text, p_rows integer
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then
    raise exception 'TS: 내보내기는 어드민만 할 수 있습니다.';
  end if;
  if p_format is null or p_format not in ('json', 'csv') then
    raise exception 'TS: 알 수 없는 내보내기 형식입니다.';
  end if;
  if p_scope is null or char_length(p_scope) not between 1 and 60 then
    raise exception 'TS: 내보내기 범위가 올바르지 않습니다.';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'TS: 해시 형식이 올바르지 않습니다.';
  end if;
  if p_rows is null or p_rows < 0 then
    raise exception 'TS: 행 수가 올바르지 않습니다.';
  end if;

  perform public.write_log('data_export', 'export', p_scope,
    jsonb_build_object('format', p_format, 'scope', p_scope,
                       'sha256', p_sha256, 'rows', p_rows));
end;
$$;

-- 3) 실행 권한
revoke execute on function public.export_hide_events() from public, anon;
revoke execute on function public.log_export(text, text, text, integer) from public, anon;
grant execute on function public.export_hide_events() to authenticated;
grant execute on function public.log_export(text, text, text, integer) to authenticated;
