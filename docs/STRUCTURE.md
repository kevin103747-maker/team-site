# 팀 작업실 사이트 구조 안내

작성일: 7-B 완료 시점 (dev 브랜치 기준)
스택: Next.js 16(App Router) · Supabase(Auth/Postgres/RLS) · Vercel · Tailwind v4

> 이 문서는 "어디를 고치면 무엇이 바뀌는지" 찾기 위한 지도입니다.
> 파일을 추가하거나 SQL을 새로 실행할 때마다 한 줄씩 갱신합니다.

## 1. 핵심 원칙 (바꾸기 전에 꼭 확인)

1. 보안과 기록 보존은 화면이 아니라 DB(RLS, 트리거, 전용 함수)가 담당합니다. 화면 코드는 안내용입니다.
2. 데이터 변경은 DB 함수(`rpc`)로만 합니다. 브라우저에서 표를 직접 수정하지 않습니다.
3. 합의·샘플 기록은 수정 불가이며 "새 버전 추가" 방식입니다. 활동 로그와 동의 기록도 수정·삭제할 수 없습니다.
4. DB 오류 문구는 `TS: ...` 형식이고, `src/lib/action-state.ts`가 화면용 문구로 바꿉니다.
5. 요청별 데이터(로그인·DB 조회)는 반드시 `<Suspense>` 안에서 읽습니다. (Cache Components 규칙, 어기면 빌드 실패)

## 2. 화면(주소)별 파일

| 주소 | 파일 | 설명 |
|---|---|---|
| `/` | `src/app/page.tsx`, `src/lib/dashboard.ts` | 홈 대시보드: 확인할 것, 내 곡, 참여할 만한 곡 |
| `/login` | `src/app/login/page.tsx`, `login-button`, `login-error` | Discord 로그인 |
| `/auth/callback` | `src/app/auth/callback/route.ts` | 로그인 후 돌아오는 처리 |
| `/consent` | `src/app/consent/page.tsx`, `actions.ts`, `consent-form` | 운영방침 동의 |
| `/pending` | `src/app/pending/page.tsx` | 승인 대기·거절 안내 |
| `/policy` | `src/app/policy/page.tsx` | 현재 운영방침 열람 |
| `/songs` | `src/app/songs/page.tsx`, `song-browser` | 곡 목록(검색·필터·정렬) |
| `/songs/new` | `src/app/songs/new/page.tsx`, `actions.ts`, `song-form` | 새 곡 만들기 |
| `/songs/[id]` | `src/app/songs/[id]/page.tsx`, `actions.ts` | 곡 상세 (개요·참여 탭) |
| `/songs/[id]?tab=samples` | `sample-section.tsx`, `sample-actions.ts` | 샘플 사용 기록 탭 |
| `/songs/[id]?tab=agreements` | `agreement-section.tsx`, `agreement-actions.ts` | 합의 기록 탭 |
| (샘플·합의 공통) | `hide-ui.tsx`, `hide-actions.ts` | 기록 숨김·해제 |
| `/songs/[id]/edit` | `edit/page.tsx`, `edit/actions.ts`, `song-form` | 곡 정보 수정 (리더·어드민) |
| `/admin/members` | `src/app/admin/members/page.tsx`, `actions.ts`, `led-songs-note` | 멤버 승인·권한·활성 관리 |
| `/admin/settings` | `src/app/admin/settings/page.tsx`, `actions.ts`, `delete-option-form` | 선택 목록 6종 관리 (어드민) |
| `/admin/policy` | `src/app/admin/policy/page.tsx`, `actions.ts`, `policy-publish-form` | 운영방침 새 버전 게시 (어드민) |
| `/admin/export` | `src/app/admin/export/page.tsx`, `download/route.ts`, `src/lib/export.ts` | 데이터 내보내기 JSON/CSV (어드민) |

## 3. 공통 파일

| 파일 | 역할 |
|---|---|
| `src/proxy.ts`, `src/lib/supabase/proxy.ts` | 모든 요청에서 로그인 세션 갱신 |
| `src/lib/supabase/server.ts`, `client.ts` | Supabase 연결(서버용/브라우저용) |
| `src/lib/auth/session.ts` | `getSessionInfo`, `requireAccess(최소권한)`: 로그인·승인·동의 확인 후 알맞은 화면으로 이동 |
| `src/lib/action-state.ts` | 서버 동작 결과 형태, DB 오류 문구 변환 |
| `src/lib/songs.ts` | 선택 목록 읽기, 라벨 맵, 날짜 표시, 안전한 링크 |
| `src/lib/song-form.ts` | 곡 입력 폼 값 읽기 |
| `src/lib/inactive.ts` | 비활성 계정 id 목록 (7-B) |
| `src/components/action-form.tsx`, `inline-action.tsx` | 서버 동작을 부르는 폼 공통 틀 |
| `src/components/check-group.tsx` | 칩 모양 다중 선택 |
| `src/components/app-header.tsx`, `nav-links`, `user-menu` | 상단바, 메뉴, 이름 버튼 메뉴 |
| `src/components/theme-provider`, `theme-switch`, `theme-toggle` | 라이트/다크/시스템 테마 |
| `src/components/logout-button.tsx` | 로그아웃 |
| `src/app/layout.tsx`, `globals.css` | 전체 레이아웃, 흑백 색상 변수, 폰트 |

## 4. DB(SQL) 파일: 번호 순서대로 실행한 것

| 파일 | 내용 |
|---|---|
| `0001_foundation.sql` | profiles, policy_versions, consents, activity_log, 권한 함수(auth_role/is_member/is_manager/is_owner), 가입·승인·권한 함수, 불변 트리거 |
| `0002_config.sql` | config_options(선택 목록 6종), 어드민 전용 설정 함수, 운영방침 게시 함수 |
| `0003_songs.sql` | songs, 장르·구하는 역할·레퍼런스, song_members(초대·요청·리더), 곡 관련 함수 전부 |
| `0004_samples.sql` | song_samples, 확인 테이블, add/revise/confirm_sample |
| `0005_agreements.sql` | song_agreements, song_agreement_confirms, add/revise/confirm_agreement. 실제 DB 정의를 조회해 복원한 기록용 파일 (운영 DB에서 실행 금지) |
| `0006_hide.sql` | record_hide_events, 숨김 중 새 버전·확인 차단 트리거, 열람 규칙 교체, list_hidden_records |
| `0007_export.sql` | export_hide_events, log_export (내보내기 기록과 해시) |
| `0008_consent_guard.sql` | auth_role()에 "현재 운영방침 동의" 조건 추가 |
| `0009_inactive.sql` | inactive_user_ids(), leave_song 수정(비활성은 남은 참여자로 안 셈) |
| `0010_leads.sql` | leads(요청 곡·체크리스트 포함), lead_views(열람 기록), songs.lead_id·lead_track_no, create/update/delete_lead, set_lead_closed, record_lead_view, create_song_with_lead, set_song_lead |

## 5. 같이 봐야 하는 묶음 (한 곳만 고치면 어긋나는 것)

- 참여자 수 계산: `songs/page.tsx`, `songs/[id]/page.tsx`, `sample-section.tsx`, `agreement-section.tsx`는 각각 따로 셉니다. 기준을 바꾸면 네 곳 모두 확인해야 합니다. (비활성 제외는 `lib/inactive.ts`)
- 홈 대시보드의 "확인할 것"(`lib/dashboard.ts`)은 합의·샘플·숨김 테이블의 컬럼명에 의존합니다. 해당 SQL의 컬럼을 바꾸면 함께 고쳐야 합니다.
- 곡 폼 항목을 바꾸면 `song-form.tsx`, `lib/song-form.ts`, 해당 `actions.ts`, DB의 `create_song`/`update_song`(0003) 네 곳이 연결됩니다.
- 권한 이름·단계를 바꾸면 `session.ts`의 rank와 라벨, 0001의 CHECK 제약, 모든 `is_*` 함수가 연결됩니다.
- 선택 목록 항목이 쓰이는 곳: 곡(장르·상태·구하는 역할·참여 역할), 샘플(소재 종류·라이선스·사용 방식). 사용 중인 항목은 삭제되지 않고 비활성만 가능합니다.

## 6. 큰 파일 (수정 시 주의)

| 파일 | 크기(약) |
|---|---|
| `src/app/songs/[id]/page.tsx` | 30KB, 가장 큼. 개요·참여 탭과 참여 관련 동작 대부분 |
| `src/app/songs/[id]/sample-section.tsx` | 17.6KB |
| `src/app/songs/[id]/agreement-section.tsx` | 14.9KB |
| `src/components/song-browser.tsx` | 11.5KB |
| `src/app/admin/members/page.tsx` | 10.4KB |

OT 이후 안정기에 `songs/[id]/page.tsx`를 탭별 파일로 나누는 것을 검토합니다. (지금은 건드리지 않음)

## 7. 작업 방식

- 브랜치: `dev`에서 작업 → 시험 통과 후 `origin/dev` 푸시 → `main` 병합·푸시(배포)
- 매 단계 순서: SQL 실행 → 확인 쿼리 → DB 시험 → 앱 파일 → `npm run build` → `npm run dev` 화면 시험 → 커밋·푸시
- SQL 오류가 나면 다시 실행하지 말고 메시지를 먼저 확인합니다.
- 운영방침 새 버전은 한 번 게시하면 수정·삭제가 안 되므로, 시험용으로 게시하지 않습니다.

## 8. 알려진 빈칸·남은 일

- [x] `supabase/migrations/0005_agreements.sql` 저장소에 추가 (DB 정의로 복원, 리허설에서 검증 예정)
- [ ] 운영방침 문서 2개를 `docs/`에 보관
- [ ] 기본 SVG 5개(`public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`) 사용 여부 확인 후 정리
- [ ] 이름이 바뀐 계정(Discord 닉네임 변경) 처리 정책
- [ ] 보안 검토에서 남았던 항목: `profiles` 열람 범위(결정 필요), 백업 절차
