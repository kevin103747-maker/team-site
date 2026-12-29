import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";
import { loadDashboard } from "@/lib/dashboard";
import { loadLeadItems } from "@/lib/dashboard-leads";
import { loadPitchSummary } from "@/lib/dashboard-pitches";
import { loadSongMembers } from "@/lib/dashboard-members";
import { WelcomeGuide } from "@/components/welcome-guide";
import {
  AvatarStack,
  EmptyLine,
  Icon,
  PermChip,
  RoleMark,
  SectionHeading,
  StatusPill,
  btnPrimary,
  btnSecondary,
  statusTone,
} from "@/components/ui";

const MAX_TODOS = 8;
const SHOW_SONGS = 5;
const SHOW_SIDE = 3;

// 화면이 열릴 때 카드가 순서대로 떠오르게 하는 지연값
const step = (i: number) => ({ "--i": i }) as CSSProperties;

const tagCls =
  "shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/75";
const rowCls =
  "group -mx-3 flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-muted/70";

// 한국 시간 기준 시간대별 한 줄
function greetingLine(now: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Seoul",
    }).format(now)
  );
  if (hour >= 5 && hour < 11) return "좋은 아침이에요. 오늘도 천천히 시작해요.";
  if (hour >= 11 && hour < 18) return "오늘 작업도 순조롭길 바라요.";
  if (hour >= 18 && hour < 23) return "저녁까지 작업 중이시군요. 수고 많으세요.";
  return "늦은 시간까지 수고 많아요.";
}

function Go() {
  return (
    <Icon
      name="arrow"
      size={15}
      className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
    />
  );
}

function SeeAll({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      {children}
      <Icon
        name="arrow"
        size={14}
        className="transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

async function HomeContent() {
  const { userId, profile } = await requireAccess("member");
  const [{ todos, mySongs, candidates }, leadSummary] = await Promise.all([
    loadDashboard(userId, profile.role === "owner"),
    loadLeadItems(userId),
  ]);

  // 피칭 현황과 참여자 이름: 내가 참여 중인 곡만 조회합니다
  const mySongIds = mySongs.map((s) => s.id);
  const myLeaderSongIds = new Set(
    mySongs.filter((s) => s.isLeader).map((s) => s.id)
  );
  const [pitchSummary, membersBySong] = await Promise.all([
    loadPitchSummary(userId, mySongIds, myLeaderSongIds),
    loadSongMembers(mySongIds),
  ]);

  const greeting = greetingLine(new Date());

  const songTitleById = new Map(mySongs.map((s) => [s.id, s.title]));
  const pitchTodos = [...pitchSummary.staleBySong.values()]
    .flat()
    .sort((a, b) => b.days - a.days)
    .map((p) => ({
      key: p.key,
      href: `/songs/${p.songId}?tab=pitches`,
      label: "피칭",
      title: `${songTitleById.get(p.songId) ?? "곡"} · ${p.targetName}`,
      detail: `제출 후 ${p.days}일째 결과 기록이 없습니다.`,
    }));
  const allTodos = [...todos, ...pitchTodos];

  const mySongsWithPitch = mySongs.map((s) => {
    const c = pitchSummary.countsBySong.get(s.id);
    return {
      ...s,
      pitchCount: c?.total ?? 0,
      acceptedCount: c?.accepted ?? 0,
      todoCount: s.todoCount + (pitchSummary.staleBySong.get(s.id)?.length ?? 0),
    };
  });

  // 가장 먼저 보여 줄 한 건과, 접어 둘 나머지
  const firstTodo = allTodos[0];
  const restTodos = allTodos.slice(1, MAX_TODOS);
  const hiddenTodoCount = Math.max(0, allTodos.length - MAX_TODOS);
  const urgentLead = leadSummary.items.find((l) => l.urgent);

  // 먼저 할 일이 있으면 그 카드의 버튼이 주 버튼이고, 없으면 "새 곡 등록"이 주 버튼
  const hasFocus = !!firstTodo || !!urgentLead;

  const shownSongs = mySongsWithPitch.slice(0, SHOW_SONGS);
  const shownLeads = leadSummary.items.slice(0, SHOW_SIDE);
  const shownCandidates = candidates.slice(0, SHOW_SIDE);

  return (
    <div className="mx-auto max-w-5xl px-6 pb-14 pt-9">
      {/* 인사말과 새로 만들기 */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xl font-bold tracking-tight">
            <span>
              안녕하세요, {profile.display_name}
              <span className="font-normal"> 님</span>
            </span>
            <PermChip>{roleLabel[profile.role]}</PermChip>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{greeting}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/leads/new" className={btnSecondary}>
            <Icon name="plus" size={15} />새 리드 등록
          </Link>
          <Link
            href="/songs/new"
            className={hasFocus ? btnSecondary : btnPrimary}
          >
            <Icon name="plus" size={15} />새 곡 등록
          </Link>
        </div>
      </header>

      {/* 지금 먼저 할 일: 한 건만 크게 */}
      {hasFocus ? (
        <div
          className="surface rise relative mt-7 overflow-hidden p-6 pl-8"
          style={step(0)}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1.5 bg-point"
          />
          {firstTodo ? (
            <>
              <p className="flex items-center gap-2 text-xs font-semibold text-point-text">
                지금 먼저 할 일
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {firstTodo.label}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xl font-bold leading-snug">
                    {firstTodo.title}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {firstTodo.detail}
                  </p>
                </div>
                <Link href={firstTodo.href} className={btnPrimary}>
                  확인하러 가기
                  <Icon name="arrow" size={15} />
                </Link>
              </div>

              {restTodos.length > 0 && (
                <details className="group mt-5 border-t border-border/70 pt-3">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <Icon
                      name="arrow"
                      size={14}
                      className="transition-transform group-open:rotate-90"
                    />
                    나머지 {allTodos.length - 1}건 보기
                  </summary>
                  <ul className="mt-2 divide-y divide-border/70">
                    {restTodos.map((t) => (
                      <li key={t.key}>
                        <Link href={t.href} className={rowCls}>
                          <span className={tagCls}>{t.label}</span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm font-medium">
                              {t.title}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {t.detail}
                            </span>
                          </span>
                          <Go />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {hiddenTodoCount > 0 && (
                    <p className="pt-2 text-xs text-muted-foreground">
                      외 {hiddenTodoCount}건은 각 곡 페이지에서 확인할 수
                      있습니다.
                    </p>
                  )}
                </details>
              )}
            </>
          ) : urgentLead ? (
            <>
              <p className="flex items-center gap-2 text-xs font-semibold text-point-text">
                마감이 가까운 리드
              </p>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xl font-bold leading-snug">
                    {urgentLead.title}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {urgentLead.label}
                  </p>
                </div>
                <Link href={`/leads/${urgentLead.id}`} className={btnPrimary}>
                  리드 보기
                  <Icon name="arrow" size={15} />
                </Link>
              </div>
            </>
          ) : null}
        </div>
      ) : (
        <p
          className="rise mt-6 flex items-center gap-2 text-sm text-muted-foreground"
          style={step(0)}
        >
          <Icon name="checkCircle" size={16} />
          지금 급하게 할 일은 없어요.
        </p>
      )}

      {/* 참여 중인 곡이 하나도 없는 사람에게만 */}
      {mySongs.length === 0 && <WelcomeGuide userId={userId} />}

      <div className="mt-10 grid items-start gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* 내 곡 */}
        <section className="rise min-w-0" style={step(1)}>
          <SectionHeading
            icon="note"
            title="내 곡"
            count={mySongsWithPitch.length}
            action={
              <SeeAll href="/songs">
                {mySongsWithPitch.length > SHOW_SONGS
                  ? `전체 ${mySongsWithPitch.length}곡`
                  : "곡 목록"}
              </SeeAll>
            }
          />
          {shownSongs.length === 0 ? (
            <div className="mt-4 flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">
                아직 참여 중인 곡이 없어요. 새 곡을 시작하거나, 오른쪽에서
                참여할 곡을 찾아보세요.
              </p>
              <Link href="/songs/new" className={btnPrimary}>
                <Icon name="plus" size={15} />첫 곡 시작하기
              </Link>
            </div>
          ) : (
            <ul className="mt-2 flex flex-col">
              {shownSongs.map((s) => (
                <li
                  key={s.id}
                  className="border-b border-border/60 last:border-b-0"
                >
                  <Link
                    href={`/songs/${s.id}`}
                    className="group flex items-center gap-5 rounded-2xl px-4 py-5 transition hover:bg-card hover:shadow-sm"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="truncate text-lg font-semibold leading-snug">
                          {s.title}
                        </span>
                        {s.todoCount > 0 && (
                          <span className="rounded-full bg-point px-2 py-0.5 text-xs font-semibold text-point-foreground">
                            확인 {s.todoCount}
                          </span>
                        )}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <StatusPill tone={statusTone(s.statusLabel)}>
                          {s.statusLabel}
                        </StatusPill>
                        {s.isLeader && <RoleMark>리더</RoleMark>}
                        {s.pitchCount > 0 && (
                          <span className="text-xs text-muted-foreground">
                            피칭 {s.pitchCount}
                            {s.acceptedCount > 0 &&
                              ` · 채택 ${s.acceptedCount}`}
                          </span>
                        )}
                      </span>
                    </span>
                    <AvatarStack names={membersBySong.get(s.id) ?? []} />
                    <Go />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 둘러볼 것: 한 면에 두 구역 */}
        <div
          className="surface rise flex min-w-0 flex-col gap-6 p-5"
          style={step(2)}
        >
          <section className="min-w-0">
            <SectionHeading
              icon="file"
              title="진행 중인 리드"
              action={
                <SeeAll href="/leads">
                  {leadSummary.openCount > shownLeads.length
                    ? `전체 ${leadSummary.openCount}개`
                    : "전체 보기"}
                </SeeAll>
              }
            />
            {shownLeads.length === 0 ? (
              <div className="mt-3 flex flex-col gap-1.5">
                <EmptyLine>진행 중인 리드가 없습니다.</EmptyLine>
                <p className="pl-6 text-xs text-muted-foreground">
                  리드를 받으면 &quot;새 리드 등록&quot;으로 팀에 공유해
                  주세요.
                </p>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border/70">
                {shownLeads.map((l) => (
                  <li key={l.id}>
                    <Link href={`/leads/${l.id}`} className={rowCls}>
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        {l.isNew && (
                          <span className="shrink-0 rounded-full bg-point px-2 py-0.5 text-[10px] font-bold text-point-foreground">
                            NEW
                          </span>
                        )}
                        <span className="truncate text-sm font-medium">
                          {l.title}
                        </span>
                      </span>
                      <StatusPill tone={l.urgent ? "orange" : "gray"}>
                        {l.label}
                      </StatusPill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="min-w-0 border-t border-border/70 pt-5">
            <SectionHeading
              icon="users"
              title="참여할 만한 곡"
              action={<SeeAll href="/songs">곡 목록</SeeAll>}
            />
            {shownCandidates.length === 0 ? (
              <div className="mt-3 flex flex-col gap-1.5">
                <EmptyLine>지금 참여자를 구하는 곡이 없습니다.</EmptyLine>
                <Link
                  href="/songs/new"
                  className="pl-6 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  직접 곡을 시작해 볼까요?
                </Link>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border/70">
                {shownCandidates.map((c) => (
                  <li key={c.id}>
                    <Link href={`/songs/${c.id}`} className={rowCls}>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {c.title}
                          </span>
                          {c.isNew && (
                            <span className="shrink-0 rounded-full bg-point px-2 py-0.5 text-[10px] font-bold text-point-foreground">
                              신규
                            </span>
                          )}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {c.seeking.length > 0
                            ? `구하는 역할: ${c.seeking.join(", ")}`
                            : "구하는 역할 미정"}
                        </span>
                      </span>
                      {c.roleMatch && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground/75">
                          <Icon name="check" size={12} />내 역할
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-6 pt-9">
            <div className="h-9 w-80 animate-pulse rounded-lg bg-muted" />
            <div className="mt-7 h-32 animate-pulse rounded-2xl bg-muted" />
            <div className="mt-10 h-48 animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
