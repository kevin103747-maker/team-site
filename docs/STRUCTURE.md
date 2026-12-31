# 팀 작업실 사이트 구조 안내

작성일: 2026-12-29 (Step 13-C 완료 시점, dev 브랜치)
스택: Next.js 16(App Router) · Supabase(Auth/Postgres/RLS) · Vercel · Tailwind v4

> 이 문서는 "어디를 고치면 무엇이 바뀌는지" 찾기 위한 지도입니다.
> 파일을 추가하거나 SQL을 새로 실행할 때마다 한 줄씩 갱신합니다.
>
> 확인 범위: 파일 이름은 `771aace` 시점의 `src/components`, `src/lib`, `docs`, `supabase/migrations` 폴더 목록으로 확인했습니다. `src/app` 아래 화면 파일은 이번에 다시 확인하지 않았고, 각 화면의 세부 동작은 이전 단계 작업 기록을 바탕으로 적었습니다. 어긋나는 곳을 발견하면 이 문서를 고칩니다. 13-B·13-C(곡 삭제) 관련 SQL과 파일은 이번에 직접 읽어 반영했습니다.


## 0. 한참 뒤에 돌아왔을 때 (먼저 확인)

```bash
cd ~/Desktop/team-site
git branch --show-current
git status --short
git fetch origin
git log --oneline -3
git log --oneline origin/dev -3
grep -n "const PAGE" src/lib/fetch-all.ts
grep -n "const STALE_DAYS" src/lib/dashboard-pitches.ts
```

- `git status --short`가 비어 있고 두 `log`가 같으면 로컬과 GitHub가 같은 상태입니다.
- `PAGE`는 `1000`, `STALE_DAYS`는 `30`이어야 정상입니다. (시험하려고 바꾼 값이 남았는지 확인하는 용도, 9번 참고)

## 1. 핵심 원칙 (바꾸기 전에 꼭 확인)

1. 보안과 기록 보존은 화면이 아니라 DB(RLS, 트리거, 전용 함수)가 담당합니다. 화면 코드는 안내용입니다.
2. 데이터 변경은 DB 함수(`rpc`)로만 합니다. 브라우저에서 표를 직접 수정하지 않습니다.
3. 합의·샘플 기록은 수정 불가이며 "새 버전 추가" 방식입니다. 피칭 기록도 수정·삭제가 안 되고, 진행 상태는 "이벤트"를 쌓아서 표현합니다. 활동 로그와 동의 기록도 수정·삭제할 수 없습니다.
4. DB 오류 문구는 `TS: ...` 형식이고, `src/lib/action-state.ts`가 화면용 문구로 바꿉니다.
5. 요청별 데이터(로그인·DB 조회)는 반드시 `<Suspense>` 안에서 읽습니다. (Cache Components 규칙, 어기면 빌드 실패)
6. 목록을 읽을 때는 `src/lib/fetch-all.ts`의 `fetchAll`을 씁니다. Supabase는 한 번에 1,000행까지만 주고 오류 없이 잘라 버리기 때문입니다. `fetchAll`에 넘기는 조회에는 `order(...)`가 반드시 있어야 합니다.
7. 리드의 "코드"와 "공개 등급"은 저장하지 않습니다. 해당 회사 관리용 항목이고 외부 반출 금지로 협의된 사항입니다. 리드 제공처 이름과 피칭 제출처 이름·메모는 활동 로그에도 남기지 않습니다.
8. 곡 목록에는 리드 제목·제공처를 보여주지 않고 마감 배지만 보여줍니다. 제공처는 리드 상세에서만 보입니다.
9. 멤버 정보 읽기: `profiles` 직접 읽기는 본인과 관리자 이상만 가능합니다(0012). 다른 멤버의 이름이 필요한 화면은 `profiles`를 직접 읽지 말고 `member_directory()`(id·닉네임·권한·상태만 반환)를 `rpc`로 부릅니다.
10. Discord ID 처리(2026-12-28 결정): 화면에는 닉네임만 표시합니다. 기록 표의 `*_discord_id` 컬럼은 증빙용으로 그대로 저장합니다. 일반 멤버가 API로 직접 읽을 수 있다는 것을 시험으로 확인했습니다(`song_members`, `songs`, `leads`). 합의·샘플·피칭 표는 시험하지 않았습니다. 막으려면 내보내기를 어드민 전용 함수로 바꾸는 작업(12-B)이 필요한데, 지금은 보류했습니다. OT에서 "화면에는 닉네임만 보이지만 기록에는 Discord ID가 함께 저장된다"고 안내합니다.
11. 임시 저장(UI-11A): 곡·리드 등록 중인 내용은 서버로 보내지 않고 이 브라우저 탭 안(`sessionStorage`)에만 남깁니다. 저장 키에 사용자 번호가 들어가고, 24시간이 지나거나 저장·취소·지우기·로그아웃을 하면 지웁니다. 리드의 받은 내용 원문·제공처·요청 곡은 저장하지 않습니다. `localStorage`로 바꾸지 않기로 했습니다.
12. 화면 모양(색, 입력란, 버튼 위계, 안내 방식)을 바꿀 때는 `docs/DESIGN.md`를 먼저 봅니다.
13. 곡 삭제는 실제로 지우지 않고 "삭제 표시"입니다(0013). `songs_select` 읽기 규칙이 `deleted_at is null`인 곡만 보여 주므로, 곡 목록·홈·리드 상세·피칭 현황은 코드 수정 없이 삭제된 곡을 건너뜁니다. 삭제는 곡 리더나 어드민이 하고(샘플·합의·피칭 기록이 있거나 다른 참여자가 있으면 어드민만), 복원은 어드민만 합니다. 삭제하면 리드 연결이 풀리고, 복원해도 연결은 돌아오지 않습니다.
14. 삭제된 곡은 동결됩니다. 수정이 막히고(0013), 새 참여·샘플·합의·피칭 행 추가가 막히고(0013), 샘플 확인·합의 확인·피칭 진행 기록 추가도 막힙니다(0014). 어드민 화면과 내보내기는 읽기 규칙을 우회하는 전용 함수(`deleted_songs()`, `export_songs()`)를 씁니다.

## 2. 화면(주소)별 파일

| 주소 | 파일 | 설명 |
|---|---|---|
| `/` | `src/app/page.tsx`, `src/lib/dashboard.ts`, `dashboard-leads.ts`, `dashboard-pitches.ts`, `dashboard-members.ts`, `src/components/welcome-guide.tsx` | 홈: "먼저 할 일" 하나를 크게, 진행 중인 리드, 내 곡(피칭·채택 수), 참여할 만한 곡(1024px 이상에서 2열). 참여한 곡이 0개인 사람에게만 첫 방문 안내를 보여 주고, 닫으면 그 브라우저에 기록 |
| `/login` | `src/app/login/page.tsx`, `login-button`, `login-error` | Discord 로그인 |
| `/auth/callback` | `src/app/auth/callback/route.ts` | 로그인 후 돌아오는 처리. 로그인 직후 `refresh_my_profile()`을 불러 Discord 닉네임을 반영(실패해도 로그인은 진행) |
| `/consent` | `src/app/consent/page.tsx`, `actions.ts`, `consent-form` | 운영방침 동의 |
| `/pending` | `src/app/pending/page.tsx` | 승인 대기·거절 안내 |
| `/policy` | `src/app/policy/page.tsx`, `markdown.tsx` | 현재 운영방침 열람(마크다운 표시, 목차) |
| `/guide` | `src/app/guide/page.tsx`, `src/lib/guide-content.ts` | 이용 가이드: 하고 싶은 일별 순서 안내(곡 만들기·샘플·합의·피칭·리드·삭제·막혔을 때). 글은 모두 `guide-content.ts`에 있고 DB는 쓰지 않음. 로그인한 멤버만 볼 수 있음 |
| `/songs` | `src/app/songs/page.tsx`, `song-browser` | 곡 목록(검색·칩 필터·정렬, 리드 배지) |
| `/songs/new` | `src/app/songs/new/page.tsx`, `actions.ts`, `song-form`, `lead-picker`, `field-row`, `draft-banner`, `src/lib/draft.ts`, `use-draft.ts` | 새 곡 등록: 제목 한 칸 + 접힘 줄(장르·구하는 역할·내 역할·설명·레퍼런스·Discord 링크), 리드 선택 또는 단독. 쓰던 내용 임시 저장. 등록하면 `/songs/[id]?welcome=1`로 이동 |
| `/songs/[id]` | `src/app/songs/[id]/page.tsx`, `actions.ts` | 곡 상세 탭 틀. 개요·참여 탭 포함 |
| `/songs/[id]` 개요 탭의 리드 카드 | `lead-section.tsx`, `lead-actions.ts`, `lead-change-form` | 곡에 연결된 리드 표시, 리드 변경(리더·어드민) |
| `/songs/[id]?tab=samples` | `sample-section.tsx`, `sample-actions.ts` | 샘플 사용 기록 탭 |
| `/songs/[id]?tab=agreements` | `agreement-section.tsx`, `agreement-actions.ts` | 합의 기록 탭 |
| `/songs/[id]?tab=pitches` | `pitch-section.tsx`, `pitch-actions.ts`, `pitch-form`, `copy-button`, `src/lib/pitches.ts` | 피칭 기록·진행 상태·제출 정보 복사 |
| (샘플·합의 공통) | `hide-ui.tsx`, `hide-actions.ts` | 기록 숨김·해제 (피칭 기록은 숨김 대상이 아님) |
| `/songs/[id]/edit` | `edit/page.tsx`, `edit/actions.ts`, `song-form` | 곡 정보 수정 (리더·어드민) |
| `/leads` | `src/app/leads/page.tsx`, `src/lib/leads.ts` | 리드 목록 |
| `/leads/new` | `leads/new/page.tsx`, `actions.ts`, `lead-form`, `field-row`, `draft-banner` | 리드 등록 (모든 멤버): 제목·받은 내용·마감을 먼저, 나머지는 접힘 줄. 임시 저장은 제목·마감만. 등록하면 `/leads/[id]?welcome=1`로 이동 |
| `/leads/[id]` | `leads/[id]/page.tsx`, `actions.ts`, `lead-view-recorder`, `watermark`, `delete-lead-form` | 리드 상세, 열람 기록, 닉네임 워터마크, 종료·재개·삭제 |
| `/leads/[id]/edit` | `leads/[id]/edit/page.tsx`, `edit/actions.ts`, `lead-form` | 리드 수정 |
| `/admin/members` | `src/app/admin/members/page.tsx`, `actions.ts`, `led-songs-note` | 멤버 승인·권한·활성 관리 |
| `/admin/settings` | `src/app/admin/settings/page.tsx`, `actions.ts`, `delete-option-form` | 선택 목록 6종 관리 (어드민) |
| `/admin/policy` | `src/app/admin/policy/page.tsx`, `actions.ts`, `policy-publish-form` | 운영방침 새 버전 게시 (어드민) |
| `/admin/export` | `src/app/admin/export/page.tsx`, `download/route.ts`, `src/lib/export.ts` | 데이터 내보내기 JSON/CSV와 백업 상태 (어드민) |
| `/admin/deleted-songs` | `src/app/admin/deleted-songs/page.tsx`, `songs/[id]/delete-actions.ts` | 삭제된 곡 목록과 복원 (어드민). `deleted_songs()`를 rpc로 불러 최대 200개 표시 |
| (곡 삭제 버튼) | `src/components/delete-song-form.tsx`, `songs/[id]/delete-actions.ts`, `songs/[id]/page.tsx` | 곡 상세 개요 탭에서 관리 권한(리더·어드민)일 때만 보임. 사유(선택, 200자)를 적고 삭제. 삭제 후 `/songs`로 이동 |
| (어드민 5개 화면 공통) | `src/components/admin-shell.tsx` | 머리띠와 어드민 메뉴 줄(멤버/목록·설정/운영방침 게시/내보내기/삭제된 곡) |
| (곡·리드 등록 직후 안내) | `src/components/next-step-note.tsx`, `songs/[id]/page.tsx`, `leads/[id]/page.tsx` | 주소 끝에 `?welcome=1`이 있고 만든 본인일 때만 안내를 보여 줌. DB는 쓰지 않음 |
| (샘플 입력 칸) | `src/components/sample-fields.tsx` | 필수 칸(소스 이름·소재 종류·라이선스·사용 방식)을 먼저, 선택 항목은 접힘 줄 |
| (합의 입력 칸) | `src/components/agreement-fields.tsx` | 분류를 고르면 예시 문장을 채움. `○○`·`(이름)`이 남아 있으면 저장 차단 |

## 3. 공통 파일

| 파일 | 역할 |
|---|---|
| `src/proxy.ts`, `src/lib/supabase/proxy.ts` | 모든 요청에서 로그인 세션 갱신 |
| `src/lib/supabase/server.ts`, `client.ts` | Supabase 연결(서버용/브라우저용) |
| `src/lib/auth/session.ts` | `getSessionInfo`, `requireAccess(최소권한)`: 로그인·승인·동의 확인 후 알맞은 화면으로 이동 |
| `src/lib/action-state.ts` | 서버 동작 결과 형태, DB 오류 문구 변환 |
| `src/lib/fetch-all.ts` | 1,000행 단위로 끝까지 읽는 공용 도우미 (`PAGE = 1000`) |
| `src/lib/songs.ts` | 선택 목록 읽기, 라벨 맵, 날짜 표시, 안전한 링크 |
| `src/lib/song-form.ts` | 곡 입력 폼 값 읽기 |
| `src/lib/inactive.ts` | 비활성 계정 id 목록 |
| `src/lib/leads.ts` | 리드 마감 상태(`leadState`)와 마감 문구(`deadlineLabel`) |
| `src/lib/pitches.ts` | 피칭 타입, 상태 라벨, 제출 정보 복사 문구 만들기 |
| `src/lib/export.ts` | 내보내기 대상 표 목록 |
| `src/components/action-form.tsx`, `inline-action.tsx` | 서버 동작을 부르는 폼 공통 틀 |
| `src/components/check-group.tsx` | 칩 모양 다중 선택 |
| `src/components/app-header.tsx`, `nav-links`, `user-menu` | 상단바, 메뉴, 이름 버튼 메뉴 |
| `src/components/theme-provider`, `theme-switch`, `theme-toggle` | 라이트/다크/시스템 테마 |
| `src/components/logout-button.tsx` | 로그아웃 |
| `src/components/markdown.tsx` | 운영방침 마크다운 표시 |
| `src/app/layout.tsx`, `globals.css` | 전체 레이아웃, 라이트·다크 색상 변수, 폰트, 공용 모양(`.surface` 카드, `.field` 입력란) |
| `src/components/ui.tsx` | 공용 부품: 아이콘, 아바타, 상태 알약, 역할 표시, 섹션 제목, 버튼 모양(큰 것 `btnPrimary`·`btnSecondary`, 카드 안 작은 것 `btnPrimarySm`·`btnSecondarySm`), 주황 배지 두 종류(`PointBadge` 채움, `NewBadge` 윤곽선) |
| `src/components/field-row.tsx` | 접힘 줄. 값이 있으면 줄 가운데에 요약을 보여 주고, 접혀 있어도 입력값은 전송됨 |
| `src/lib/draft.ts`, `use-draft.ts`, `src/components/draft-banner.tsx` | 임시 저장 도우미, 훅, "쓰던 내용이 있어요" 배너 |
| `src/components/next-step-note.tsx` | 등록 직후 "다음에 할 일" 안내 |
| `src/components/welcome-guide.tsx` | 홈 첫 방문 안내 |
| `src/lib/dashboard-members.ts` | 홈에서 쓰는 곡별 참여자 읽기 |

## 4. DB(SQL) 파일: 번호 순서대로 실행한 것

| 파일 | 내용 |
|---|---|
| `0001_foundation.sql` | profiles, policy_versions, consents, activity_log, 권한 함수(auth_role/is_member/is_manager/is_owner), 가입·승인·권한 함수, 불변 트리거 |
| `0002_config.sql` | config_options(선택 목록 6종), 어드민 전용 설정 함수, 운영방침 게시 함수 |
| `0003_songs.sql` | songs, 장르·구하는 역할·레퍼런스, song_members(초대·요청·리더), 곡 관련 함수 전부 |
| `0004_samples.sql` | song_samples, 확인 테이블, add/revise/confirm_sample |
| `0005_agreements.sql` | song_agreements, song_agreement_confirms, add/revise/confirm_agreement. 실제 DB 정의를 조회해 복원한 기록용 파일 (이미 운영 중인 DB에서는 실행 금지, 새 DB에서는 순서대로 실행해야 함. 8번 참고) |
| `0006_hide.sql` | record_hide_events, 숨김 중 새 버전·확인 차단 트리거, 열람 규칙 교체, list_hidden_records. 숨김은 샘플·합의만 가능 |
| `0007_export.sql` | export_hide_events, log_export (내보내기 기록과 해시) |
| `0008_consent_guard.sql` | auth_role()에 "현재 운영방침 동의" 조건 추가 |
| `0009_inactive.sql` | inactive_user_ids(), leave_song 수정(비활성은 남은 참여자로 안 셈) |
| `0010_leads.sql` | leads(요청 곡·체크리스트 포함), lead_views(열람 기록), songs.lead_id·lead_track_no, create/update/delete_lead, set_lead_closed, record_lead_view, create_song_with_lead, set_song_lead |
| `0011_pitches.sql` | song_pitches, song_pitch_events, record_pitch, add_pitch_event. 제출 시점의 참여자·샘플·합의 확인 현황을 스냅샷으로 저장. 곡당 100건, 피칭당 이벤트 30개 제한 |
| `0012_profile_privacy.sql` | `profiles` 직접 읽기를 본인+관리자 이상으로 축소, `member_directory()`(멤버용 닉네임 목록), `refresh_my_profile()`(로그인 때 닉네임 갱신, 바뀌면 `name_changed` 로그) |
| `0013_song_delete.sql` | songs에 삭제 표시 칸 4개(`deleted_at`, `deleted_by`, `deleted_by_name`, `delete_reason`), 읽기 규칙에 `deleted_at is null` 추가, 삭제된 곡 수정 차단 트리거, 삭제된 곡에 새 참여·샘플·합의·피칭 행 추가 차단 트리거 4개, `delete_song`, `restore_song`, `deleted_songs`, `export_songs` |
| `0014_deleted_song_freeze.sql` | 삭제된 곡의 샘플 확인·합의 확인·피칭 진행 기록 추가 차단. 부모 기록을 거쳐 곡을 찾는 트리거 3개와 `_block_child_if_song_deleted()` |

참고: `lead_views`와 `song_pitches.lead_id`에는 외래키를 걸지 않았습니다. 삭제할 수 없는 표가 리드 삭제를 막지 않게 하려는 의도입니다.

## 5. 같이 봐야 하는 묶음 (한 곳만 고치면 어긋나는 것)

- 참여자 수 계산: `songs/page.tsx`, `songs/[id]/page.tsx`, `sample-section.tsx`, `agreement-section.tsx`는 각각 따로 셉니다. 기준을 바꾸면 모두 확인해야 합니다. (비활성 제외는 `lib/inactive.ts`)
- 홈 "확인할 것": `lib/dashboard.ts`는 합의·샘플·참여 기록의 열 이름에 의존하고, `lib/dashboard-pitches.ts`는 `song_pitches`·`song_pitch_events`의 열 이름과 이벤트 종류에 의존합니다. 해당 SQL의 열을 바꾸면 함께 고쳐야 합니다.
- 홈 "내 곡": `dashboard.ts`가 곡 목록을 만들고, `page.tsx`가 `dashboard-pitches.ts`의 결과를 합칩니다. 둘의 형태가 어긋나면 빌드가 실패합니다.
- 오래된 피칭 알림 기준(`STALE_DAYS`)과 알림 대상(진행자·곡 리더)은 `dashboard-pitches.ts` 한 곳에 있습니다.
- 곡 폼 항목을 바꾸면 `song-form.tsx`, `lib/song-form.ts`, 해당 `actions.ts`, DB의 `create_song`/`update_song`/`create_song_with_lead`(0003·0010)가 연결됩니다.
- 리드 마감 표시: `lib/leads.ts`의 `leadState`·`deadlineLabel`을 곡 목록, 곡 상세 리드 카드, 홈, 리드 목록이 함께 씁니다.
- 피칭 복사 문구: `lib/pitches.ts`의 `buildCopyText`가 만들고, 스냅샷 구조(`participants_snapshot` 등)에 의존합니다.
- 내보내기 대상 표: `lib/export.ts`의 목록과 `docs/MONTHLY-BACKUP.md` 4번의 대조 SQL은 표를 추가할 때 함께 갱신해야 합니다.
- 권한 이름·단계를 바꾸면 `session.ts`의 rank와 라벨, 0001의 CHECK 제약, 모든 `is_*` 함수가 연결됩니다.
- 선택 목록 항목이 쓰이는 곳: 곡(장르·상태·구하는 역할·참여 역할), 샘플(소재 종류·라이선스·사용 방식). 사용 중인 항목은 삭제되지 않고 비활성만 가능합니다.
- 멤버 이름 목록: 곡 상세(`songs/[id]/page.tsx`)의 초대 후보·리더 이름·양도 후보와 피칭 탭(`pitch-section.tsx`)의 진행자 후보는 `member_directory()`를 씁니다. 이 함수가 돌려주는 열을 바꾸면 두 화면이 함께 영향을 받습니다.
- 닉네임 갱신: `auth/callback/route.ts`와 DB의 `refresh_my_profile()`이 연결됩니다. 기록 표의 `*_name` 열은 당시 이름을 그대로 보존하므로 갱신 대상이 아닙니다.
- 임시 저장: `draft.ts`의 `keepSongDraft`는 곡 폼의 칸 이름(`title`, `description`, `genres`, `seeking`, `roles`, `thread_url`, `ref_title_N`·`ref_url_N`·`ref_note_N`)에 의존합니다. 칸 이름을 바꾸면 함께 고칩니다. `keepLeadDraft`는 `title`, `deadline_at`만 저장하며, 원문 같은 칸을 여기에 더하지 않는 것이 규칙입니다. 새 등록 화면에만 켜지고, 수정 화면은 `draftUserId`를 넘기지 않아 꺼져 있습니다. 로그아웃 때 지우는 `clearAllDrafts()`는 지금 `user-menu.tsx`에만 있습니다.
- 등록 직후 안내: `songs/new/actions.ts`·`leads/new/actions.ts`의 이동 주소(`?welcome=1`)와 `songs/[id]/page.tsx`·`leads/[id]/page.tsx`의 안내 조건이 짝입니다. 한쪽만 바꾸면 안내가 안 뜹니다.
- 합의 분류 목록: `agreement-fields.tsx`와 `agreement-section.tsx`가 각자 목록을 가지고 있어, 분류를 바꾸면 둘 다 고칩니다. DB의 분류 제약(`0005`)도 함께 봅니다.
- 입력란 모양: `globals.css`의 `.field`(선택 칩은 `border-control bg-field`)를 모든 입력란이 씁니다. 새 입력란도 같은 클래스를 씁니다.
- 접힘 줄(`field-row.tsx`)은 `song-form`, `lead-form`, `sample-fields`, `pitch-form`이 함께 씁니다. 모양을 바꾸면 네 곳이 함께 달라집니다.
- 삭제된 곡: 삭제 여부는 `songs_select` 읽기 규칙 한 곳에서 걸러서, 곡 표를 읽는 화면은 따로 고치지 않았습니다. 곡 표를 읽는 새 화면을 만들 때 어드민 도구가 필요하면 읽기 규칙을 우회하는 함수를 따로 만들어야 합니다. `lib/export.ts`의 곡 표는 `export_songs`를 씁니다. 월간 백업 대조 SQL의 `songs` 행 수에는 삭제된 곡도 포함되므로, 내보내기 파일의 곡 행 수와 같아야 합니다.
- 이용 가이드 문구: `lib/guide-content.ts`는 화면의 탭·버튼 이름과 동작 규칙(필수 칸, 권한, 30일 알림 등)을 글로 옮긴 것입니다. 화면의 이름이나 규칙을 바꾸면 가이드 문구도 같이 고칩니다.
- 버튼·배지 모양: 버튼은 `ui.tsx`의 것만 씁니다. 화면 파일에 버튼 클래스 문자열을 새로 적지 않습니다(UI-12A에서 복사본 4개를 없앴습니다). 주황 배지는 `PointBadge`(내가 할 일)와 `NewBadge`(새로 올라옴) 두 종류이고, 모양이나 문구를 바꾸려면 `ui.tsx` 한 곳만 고칩니다. 로그인 화면의 큰 버튼(`login-button.tsx`)은 화면에 하나뿐이라 따로 둡니다.

## 6. 큰 파일 (수정 시 주의)

| 파일 | 크기(약) | 비고 |
|---|---|---|
| `src/app/songs/[id]/page.tsx` | 약 40KB (`771aace`에서 확인) | 가장 큼. 탭 틀, 개요·참여 탭과 참여 관련 동작 대부분, 등록 직후 안내 |
| `src/app/songs/[id]/pitch-section.tsx` | 18.7KB | 피칭 탭 |
| `src/app/songs/[id]/sample-section.tsx` | 17.6KB | 7-B 시점 크기, 이후 미확인 |
| `src/app/songs/[id]/agreement-section.tsx` | 14.9KB | |
| `src/app/leads/[id]/page.tsx` | 약 18KB (`771aace`에서 확인) | 리드 상세, 등록 직후 안내 포함 |
| `src/components/song-browser.tsx` | 11.5KB | 7-B 시점 크기, 리드 필터 추가 후 커졌을 수 있음 |
| `src/app/page.tsx` | 10.6KB | 홈 |
| `src/app/admin/members/page.tsx` | 10.4KB | |
| `src/components/lead-form.tsx` | 약 16KB (UI-11A 시점) | 리드 등록·수정 폼, 임시 저장 포함 |

안정기에 `songs/[id]/page.tsx`를 탭별 파일로 나누는 것을 검토합니다. (지금은 건드리지 않음)

## 7. 작업 방식

- 브랜치: `dev`에서 작업 → 시험 통과 후 `origin/dev` 푸시 → 서비스 시작 전에 `main` 병합·푸시(배포). 지금 `main`은 `dev`보다 한참 뒤에 있고, 서비스 시작 전에 한 번에 합칩니다.
- 매 단계 순서: SQL 실행 → 확인 쿼리 → DB 시험 → 앱 파일 → `npm run build` → `npm run dev` 화면 시험 → 커밋·푸시
- SQL 오류가 나면 다시 실행하지 말고 메시지를 먼저 확인합니다.
- 커밋 전에 `git status --short`로 바뀐 파일을 확인하고, `.env`나 `node_modules`가 보이면 커밋하지 않습니다.
- 푸시한 뒤에는 GitHub에서 최신 커밋이 올라갔는지 확인합니다. (푸시가 조용히 안 되는 경우가 있었음)
- 운영방침 새 버전은 한 번 게시하면 수정·삭제가 안 되므로, 시험용으로 게시하지 않습니다.
- 월간 백업은 `docs/MONTHLY-BACKUP.md`를 따릅니다.
- SQL 파일을 저장소에 올린 것과 Supabase SQL Editor에서 실행한 것은 별개입니다. 실행한 뒤에는 반드시 10번 점검 쿼리로 확인합니다. (2026-12-28: 시험 중에 `0010`이 DB에 없는 것을 발견함)
- SQL Editor의 `Success. No rows returned`는 "실행 성공"일 때도, 확인 쿼리의 결과가 0줄일 때도 똑같이 나옵니다. 확인 쿼리는 `count(*)`처럼 숫자로 돌려받게 짜서 구분합니다.
- SQL을 실행하기 전에 SQL Editor 왼쪽 위의 프로젝트 ID가 `.env.local`의 `NEXT_PUBLIC_SUPABASE_URL` 앞부분과 같은지 확인합니다.
- 화면 모양을 바꾸는 단계(UI-n)는 `docs/DESIGN.md`를 따르고, 라이트·다크 둘 다 확인합니다.

## 8. 알려진 빈칸·남은 일

- [x] `supabase/migrations/0005_agreements.sql` 저장소에 추가 (DB 정의로 복원)
- [x] 월간 백업 절차 문서 (`docs/MONTHLY-BACKUP.md`)
- [x] 이름이 바뀐 계정 처리: `refresh_my_profile()`이 로그인 때 닉네임 갱신 (0012, 함수 동작은 시험함)
- [x] `profiles` 열람 범위: 본인+관리자 이상으로 축소, 멤버용은 `member_directory()` (0012, 시험함)
- [x] Discord ID 처리: 그대로 두기로 결정, 12-B 보류 (1번 원칙 10 참고)
- [ ] 실제 Discord 닉네임을 바꾼 뒤 다시 로그인해서 사이트 이름이 바뀌고 `name_changed` 로그가 생기는지 확인 (Supabase가 로그인 때 최신 이름을 채워 주는지는 아직 확인 못 함)
- [ ] 화면 확인: 홈, `/leads`(리드 등록·열람 기록), 곡 상세 피칭 탭. 연결된 DB에 `0010`이 2026-12-28에야 적용되었으므로 그 전에는 이 화면들을 제대로 본 적이 없을 수 있음
- [ ] Vercel의 `NEXT_PUBLIC_SUPABASE_URL`이 `.env.local`과 같은 프로젝트를 가리키는지 확인 (프리뷰·프로덕션 각각)
- [ ] 운영방침 문서 2개를 `docs/`에 보관
- [x] 기본 SVG 5개(`public/file.svg` 등) 삭제함 (참조 없음 확인 후, 커밋 `6c13bd6`)
- [ ] 팀 이름이 정해지면 `0015`: 피칭 복사본에 `팀명(활동명)` 크레딧, AI 사용 도구 내역 추가
- [x] UI-11A(임시 저장)·UI-11B(등록 직후 안내) 화면 시험 통과 (2026-12-31): 쓰던 내용 안내·이어서 쓰기·지우기, 탭을 닫으면 사라짐, 리드 원문은 저장 안 됨, 곡·리드 등록 직후 안내와 버튼, 등록 후 임시 저장 삭제, 상단 메뉴 로그아웃 후 삭제. 라이트·다크 확인. 계정이 하나뿐이라 "다른 멤버가 같은 곡을 열 때 안내가 안 보이는지"는 시험하지 못함
- [ ] `logout-button.tsx` 등 `user-menu.tsx` 밖의 로그아웃 경로에서도 임시 저장이 지워지는지 확인 (`grep -rn "signOut" src`로 찾기). 상단 메뉴의 로그아웃은 확인함(2026-12-31). 그 밖의 경로는 아직 확인 안 함
- [ ] 라이트·다크 전체 화면 점검 (UI-10 이후 이상한 곳을 스크린샷으로 모아 한꺼번에 고침)
- [ ] 그래픽 보강(파형 모티프 등)은 위 점검 결과를 보고 결정
- [ ] 서비스 시작 전: `dev` → `main` 병합
- [ ] 서비스 시작 전: 새 Supabase 프로젝트로 옮길 경우 SQL `0001`~`0014`를 번호 순서대로 실행하고 10번 점검 쿼리로 확인
  - `0005`는 운영 DB 정의를 조회해 복원한 파일이고, 열람 규칙 2개는 추정입니다. 새 DB에서 처음 실행되는 것이므로, 실행 후 오류가 없는지와 `0006` 이후가 이어서 실행되는지 확인합니다.
  - 환경변수(Supabase URL·키)는 Vercel의 Production 적용 환경에도 넣어야 합니다. 예전에 적용 환경 문제로 "Internal Server Error"가 난 적이 있습니다.
  - Discord 로그인의 Redirect URL도 새 주소로 맞춥니다.
- [x] 곡 삭제 기능(13-A~13-C): DB 적용·시험, 화면 시험 통과
- [ ] 삭제된 곡에서 아직 막히지 않은 것: 참여 상태 변경(초대 수락·나가기)과 내 역할 수정. 막았을 때 비활성 멤버 처리 등 기존 흐름이 깨지는지 확인 필요
- [ ] 삭제된 곡의 샘플·합의·피칭 기록을 참여자가 API로 직접 읽는 것은 가능함(화면에서는 곡 상세가 "찾을 수 없음"). 막으려면 읽기 규칙 3개를 고쳐야 하며 어드민 화면·내보내기 영향 확인 필요
- [x] 이용 가이드 문구를 실제 화면의 버튼·탭 이름과 대조 (UI-12B, 커밋 `0dea150`, `9e49488`): 버튼·결과 이름은 코드와 맞춰 고침. 단, 홈의 "지금 먼저 할 일"에서 초대를 수락하는 방식은 계정 하나로는 시험하지 못해 미확인
- [ ] 개발 서버(`npm run dev`)에서 모든 화면에 `Date.now()` 오류 로그가 뜸. `AppHeader` 줄을 가리키며 옛 커밋 `4b8d8bb`에서도 똑같이 떴음(12A·12B와 무관). 빌드는 통과하고 화면은 정상. 배포(Vercel) 후에도 로그에 보이면 `app-header.tsx`부터 확인
- [x] UI-12A: 작은 글자 12px 이상, 글자색 두 단계, 주 버튼 복사본 통합, 주황 배지 두 종류, 어드민 멤버 화면 버튼 통일 (커밋 `16f15db`, `bec057e`, `5e5f1ba`)

현재 연결된 DB: `0001`~`0014` 적용. 10번 점검 쿼리 9줄 모두 통과 (2026-12-29). `0014`는 자동 취소 시험으로도 확인했습니다.


## 9. 시험하려고 바꿨다가 되돌려야 하는 값

| 파일 | 정상 값 | 시험할 때 | 바꾸면 생기는 문제 |
|---|---|---|---|
| `src/lib/fetch-all.ts` | `const PAGE = 1000;` | `2` 등으로 낮춰 잘림 방지 확인 | 그대로 두면 목록 조회가 비효율적으로 쪼개짐 |
| `src/lib/dashboard-pitches.ts` | `const STALE_DAYS = 30;` | `0`으로 낮춰 알림 확인 | 그대로 두면 모든 제출됨 피칭이 알림으로 뜸 |

커밋 스크립트가 두 값을 확인하고, 틀리면 커밋을 중단합니다.

## 10. DB 적용 점검 쿼리 (SQL 실행 후, 새 DB로 옮긴 후 실행)

Supabase SQL Editor에 붙여 넣어 실행합니다. 항상 9줄이 나오고, 9줄 모두 `ok`가 `true`이면 `0001`~`0014`가 모두 적용된 것입니다. `false`인 줄이 있으면 그 줄이 가리키는 SQL 파일이 빠졌거나 일부만 들어간 것이니, 재실행하지 말고 결과 표를 먼저 확인합니다. 표나 함수를 추가하는 SQL을 실행할 때는 `expected`도 함께 고칩니다.

```sql
select item, value, expected, (value = expected) as ok
from (
  select 1 as n, 'public 표 20개' as item,
         (select count(*)::text from pg_tables where schemaname = 'public') as value,
         '20' as expected
  union all
  select 2, '리드·피칭 표 4개 (RLS 켜짐)',
         (select count(*)::text from pg_tables
           where schemaname = 'public' and rowsecurity
             and tablename in ('leads', 'lead_views', 'song_pitches', 'song_pitch_events')),
         '4'
  union all
  select 3, '함수 14개 (0010·0011·0012)',
         (select count(*)::text from pg_proc
           where pronamespace = 'public'::regnamespace
             and proname in ('create_lead', 'update_lead', 'set_lead_closed', 'delete_lead',
                             'record_lead_view', 'create_song_with_lead', 'set_song_lead',
                             'record_pitch', 'add_pitch_event',
                             '_pitch_participants', '_pitch_samples', '_pitch_agreements',
                             'member_directory', 'refresh_my_profile')),
         '14'
  union all
  select 4, 'songs 새 컬럼 2개',
         (select count(*)::text from information_schema.columns
           where table_schema = 'public' and table_name = 'songs'
             and column_name in ('lead_id', 'lead_track_no')),
         '2'
  union all
  select 5, '보호 트리거 3개',
         (select count(*)::text from pg_trigger
           where not tgisinternal
             and tgname in ('lead_views_guard', 'song_pitches_immutable',
                            'song_pitch_events_immutable')),
         '3'
  union all
  select 6, 'profiles 규칙: 관리자 O, 멤버 X',
         coalesce(
           (select (qual like '%is_manager%' and qual not like '%is_member%')::text
              from pg_policies
             where schemaname = 'public' and tablename = 'profiles'
               and policyname = 'profiles_select'),
           '없음'),
         'true'
  union all
  select 7, '삭제 곡 함수 7개 (0013·0014)',
         (select count(*)::text from pg_proc
           where pronamespace = 'public'::regnamespace
             and proname in ('delete_song', 'restore_song', 'deleted_songs', 'export_songs',
                             '_songs_deleted_guard', '_block_if_song_deleted',
                             '_block_child_if_song_deleted')),
         '7'
  union all
  select 8, '삭제 곡 보호 트리거 8개 (0013·0014)',
         (select count(*)::text from pg_trigger
           where not tgisinternal
             and tgname in ('songs_deleted_guard', 'song_members_block_deleted',
                            'song_samples_block_deleted', 'song_agreements_block_deleted',
                            'song_pitches_block_deleted', 'song_sample_confirms_block_deleted',
                            'song_agreement_confirms_block_deleted',
                            'song_pitch_events_block_deleted')),
         '8'
  union all
  select 9, 'songs 삭제 칸 4개 + 읽기 규칙 (칸 수/규칙에 deleted_at)',
         (select count(*)::text from information_schema.columns
           where table_schema = 'public' and table_name = 'songs'
             and column_name in ('deleted_at', 'deleted_by', 'deleted_by_name', 'delete_reason'))
         || '/' ||
         coalesce(
           (select (qual like '%deleted_at%')::text
              from pg_policies
             where schemaname = 'public' and tablename = 'songs'
               and policyname = 'songs_select'),
           '없음'),
         '4/true' 
) t
order by n;
```