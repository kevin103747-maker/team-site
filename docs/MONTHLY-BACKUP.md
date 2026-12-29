# 월간 백업 점검 절차 (어드민)

주기: 매월 1회 (캘린더에 반복 알림 등록). 사이트 `/admin/export`의 "백업 상태"가 30일을 넘기면 경고를 표시합니다.
원칙: 사이트 기록이 정본이고, 이 백업은 "기록이 사라지거나 바뀌었다는 분쟁"에 대비한 사본입니다.

## 1. 내려받기

1. 팀원이 기록을 올리지 않는 조용한 시간에 진행합니다. (내보내기는 표를 차례로 읽어서 같은 순간의 스냅숏이 아닙니다.)
2. `/admin/export` → "전체 백업 내려받기".
3. 파일 이름은 `team-site-backup-날짜-시각.json`입니다. 열기 전에, 이름을 바꾸기 전에 다음 단계부터 진행합니다.
4. 내려받을 때마다 활동 로그에 영구 기록이 남습니다. 연습용으로 여러 번 받으면 기록이 그만큼 쌓입니다.

## 2. 해시 확인 (파일 그대로인지)

```bash
shasum -a 256 ~/Downloads/team-site-backup-날짜-시각.json
```

출력된 64자리가 `/admin/export` 화면 "최근 내보내기" 맨 위 항목의 SHA-256과 같아야 합니다. 다르면 아래를 확인합니다.
- 같은 이름으로 여러 번 받아 `(1)`이 붙은 다른 파일을 확인한 건 아닌지
- 파일을 열어서 저장하거나 편집기로 고친 건 아닌지 (그런 파일은 다시 받습니다)
- 내려받는 중 실패한 시도의 기록이 위쪽에 남아 있는 건 아닌지 (가장 최근 항목을 기준으로 봅니다)

## 3. 내용 점검 (표별 행 수)

```bash
node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("내보낸 시각:",d.meta.exported_at);console.table(d.meta.row_counts);const bad=Object.keys(d.tables).filter(k=>d.tables[k].length!==d.meta.row_counts[k]);console.log(bad.length?"불일치: "+bad.join(", "):"표별 행 수 일치")' ~/Downloads/team-site-backup-날짜-시각.json
```

"표별 행 수 일치"가 나와야 합니다. 이어서 파일 크기를 Finder에서 확인해 기록합니다. 4.5MB에 가까워지면 내보내기 방식을 바꿔야 합니다.

## 4. DB 행 수와 대조

Supabase SQL Editor에서 실행하고, 3번의 표와 비교합니다.

```sql
select 'profiles' as table_name, count(*) as n from public.profiles
union all select 'policy_versions', count(*) from public.policy_versions
union all select 'consents', count(*) from public.consents
union all select 'activity_log', count(*) from public.activity_log
union all select 'config_options', count(*) from public.config_options
union all select 'songs', count(*) from public.songs
union all select 'song_genres', count(*) from public.song_genres
union all select 'song_seeking_roles', count(*) from public.song_seeking_roles
union all select 'song_references', count(*) from public.song_references
union all select 'song_members', count(*) from public.song_members
union all select 'song_member_roles', count(*) from public.song_member_roles
union all select 'song_samples', count(*) from public.song_samples
union all select 'song_sample_confirms', count(*) from public.song_sample_confirms
union all select 'song_agreements', count(*) from public.song_agreements
union all select 'song_agreement_confirms', count(*) from public.song_agreement_confirms
union all select 'song_pitches', count(*) from public.song_pitches
union all select 'song_pitch_events', count(*) from public.song_pitch_events
union all select 'leads', count(*) from public.leads
union all select 'lead_views', count(*) from public.lead_views
union all select 'record_hide_events', count(*) from public.record_hide_events;
```

- `activity_log`는 DB가 파일보다 1 많은 것이 정상입니다. 이번 내보내기 자체의 기록이 파일을 만든 뒤에 남기 때문입니다.
- `songs`는 삭제 표시된 곡까지 포함해서 세므로, 파일(`export_songs`)과 같아야 합니다. 다르면 삭제된 곡이 파일에서 빠졌다는 뜻입니다.
- 다른 표는 같아야 합니다. 그 사이에 다른 멤버가 기록을 올렸다면 조금 다를 수 있습니다. 그때는 조용한 시간에 다시 받습니다.
- 그 외의 차이(특히 `profiles`나 숨김 관련 표)는 어드민 계정이 읽지 못하는 행이 있다는 뜻일 수 있으니, 그대로 두지 말고 확인합니다.

## 5. 보관

1. 프로젝트 폴더(`~/Desktop/team-site`) 밖에 보관합니다. 팀원 Discord ID와 숨김 기록 내용이 들어 있어서 GitHub에 올라가면 안 됩니다.
2. 개인 클라우드의 비공개 폴더에 한 부, 다른 저장 장치(외장 디스크 등)에 한 부 둡니다. 어드민 기기 하나가 고장 나도 남도록 장소를 둘 이상으로 합니다.
3. 파일 자체를 팀에 공유하지 않습니다. 공유하는 것은 해시뿐입니다.

## 6. 해시 공유 (Discord, 팀원 전체가 읽기만 가능한 채널)

```
[백업 해시] 2026-12-03 15:30 (KST)
파일: team-site-backup-20261203-1530.json
행 수 합계: (화면의 최근 내보내기 행 수)
SHA-256: (64자리)
```

- 올린 메시지는 수정하지 않습니다. 잘못 올렸다면 새 메시지로 정정합니다.
- 3~4번 점검에서 이상이 있었다면 그 사실도 함께 적습니다.

## 7. 이 백업이 하지 못하는 것

- 해시는 "공유한 시점 이후 파일이 바뀌지 않았다"만 증명합니다. 그 시점에 DB 전체가 담겼는지는 4번 대조로 확인합니다.
- 로그인 정보(`auth.users`)는 포함되지 않습니다. 이 파일만으로 DB를 자동 복구할 수는 없고, 기록을 읽고 증빙하는 용도입니다.
