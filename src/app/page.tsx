import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";
import { loadDashboard } from "@/lib/dashboard";
import { loadLeadItems } from "@/lib/dashboard-leads";
import { loadPitchSummary } from "@/lib/dashboard-pitches";
import { loadSongMembers } from "@/lib/dashboard-members";
import {
  AvatarStack,
  EmptyLine,
  Icon,
  PermChip,
  RoleMark,
  SectionHeading,
  StatTile,
  StatusPill,
  btnPrimary,
  btnSecondary,
} from "@/components/ui";

const MAX_TODOS = 8;

// 화면이 열릴 때 카드가 순서대로 떠오르게 하는 지연값
const step = (i: number) => ({ "--i": i }) as CSSProperties;

const tagCls =
  "shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/75";
const rowCls =
  "group -mx-3 flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-muted/70";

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

  const shownTodos = allTodos.slice(0, MAX_TODOS);
  const hiddenTodoCount = allTodos.length - shownTodos.length;

  const summary =
    allTodos.length > 0
      ? `확인할 것이 ${allTodos.length}건 있습니다.`
      : "지금 확인할 것은 없습니다.";

  return (
    <>
      {/* 인사말 영역: 상단바와 같은 톤으로 이어짐 */}
      <section className="bg-hero">
        <div className="mx-auto max-w-5xl px-6 pb-8 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xl font-bold tracking-tight">
                <span>
                  안녕하세요, {profile.display_name}
                  <span className="font-normal"> 님</span>
                </span>
                <PermChip>{roleLabel[profile.role]}</PermChip>
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">{summary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/leads/new" className={btnSecondary}>
                <Icon name="plus" size={15} />새 리드 등록
              </Link>
              <Link href="/songs/new" className={btnPrimary}>
                <Icon name="plus" size={15} />새 곡 등록
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="확인할 것" value={allTodos.length} />
            <StatTile label="진행 중인 리드" value={leadSummary.openCount} />
            <StatTile label="내 곡" value={mySongsWithPitch.length} />
            <StatTile label="참여할 만한 곡" value={candidates.length} />
          </div>
        </div>
      </section>

      {/* 본문: 왼쪽은 내 일, 오른쪽은 새로 둘러볼 것 */}
      <div className="mx-auto grid max-w-5xl gap-x-6 gap-y-8 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section className="rise" style={step(1)}>
            <SectionHeading
              icon="inbox"
              title="확인할 것"
              count={allTodos.length}
            />
            {shownTodos.length === 0 ? (
              <div className="mt-3">
                <EmptyLine>지금 확인할 항목이 없습니다.</EmptyLine>
              </div>
            ) : (
              <div className="surface mt-3 px-5 py-2">
                <ul className="divide-y divide-border/70">
                  {shownTodos.map((t) => (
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
                  <p className="border-t border-border/70 py-3 text-xs text-muted-foreground">
                    외 {hiddenTodoCount}건은 각 곡 페이지에서 확인할 수
                    있습니다.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rise" style={step(2)}>
            <SectionHeading
              icon="note"
              title="내 곡"
              count={mySongsWithPitch.length}
              action={<SeeAll href="/songs">곡 목록</SeeAll>}
            />
            <div className="surface mt-3 px-5 py-2">
              {mySongsWithPitch.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  아직 참여 중인 곡이 없습니다. &quot;참여할 만한 곡&quot;에서
                  찾아보거나 새 곡을 등록해 보세요.
                </p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {mySongsWithPitch.map((s) => (
                    <li key={s.id}>
                      <Link href={`/songs/${s.id}`} className={rowCls}>
                        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <span className="truncate text-[15px] font-semibold">
                            {s.title}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <StatusPill>{s.statusLabel}</StatusPill>
                            {s.isLeader && <RoleMark>리더</RoleMark>}
                            {s.pitchCount > 0 && (
                              <span className="text-xs text-muted-foreground">
                                피칭 {s.pitchCount}
                                {s.acceptedCount > 0 &&
                                  ` · 채택 ${s.acceptedCount}`}
                              </span>
                            )}
                            {s.todoCount > 0 && (
                              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                                확인 {s.todoCount}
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
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <section className="rise" style={step(3)}>
            <SectionHeading
              icon="file"
              title="진행 중인 리드"
              action={
                <SeeAll href="/leads">
                  {leadSummary.openCount > leadSummary.items.length
                    ? `전체 ${leadSummary.openCount}개`
                    : "전체 보기"}
                </SeeAll>
              }
            />
            {leadSummary.items.length === 0 ? (
              <div className="mt-3 flex flex-col gap-1.5">
                <EmptyLine>진행 중인 리드가 없습니다.</EmptyLine>
                <p className="pl-6 text-xs text-muted-foreground">
                  리드를 받으면 &quot;새 리드 등록&quot;으로 팀에 공유해
                  주세요.
                </p>
              </div>
            ) : (
              <div className="surface mt-3 px-5 py-2">
                <ul className="divide-y divide-border/70">
                  {leadSummary.items.map((l) => (
                    <li key={l.id}>
                      <Link href={`/leads/${l.id}`} className={rowCls}>
                        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <span className="flex items-center gap-2">
                            {l.isNew && (
                              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                                NEW
                              </span>
                            )}
                            <span className="truncate text-sm font-semibold">
                              {l.title}
                            </span>
                          </span>
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <StatusPill strong={l.urgent}>{l.label}</StatusPill>
                            {l.songCount > 0 && (
                              <span className="text-xs text-muted-foreground">
                                붙은 곡 {l.songCount}
                              </span>
                            )}
                          </span>
                        </span>
                        <Go />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rise" style={step(4)}>
            <SectionHeading
              icon="users"
              title="참여할 만한 곡"
              action={<SeeAll href="/songs">곡 목록</SeeAll>}
            />
            {candidates.length === 0 ? (
              <div className="mt-3">
                <EmptyLine>지금 참여자를 구하는 곡이 없습니다.</EmptyLine>
              </div>
            ) : (
              <div className="surface mt-3 px-5 py-2">
                <ul className="divide-y divide-border/70">
                  {candidates.map((c) => (
                    <li key={c.id}>
                      <Link href={`/songs/${c.id}`} className={rowCls}>
                        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold">
                              {c.title}
                            </span>
                            {c.isNew && (
                              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                                신규
                              </span>
                            )}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <StatusPill>{c.statusLabel}</StatusPill>
                            {c.roleMatch && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground/75">
                                <Icon name="check" size={12} />내 역할과 맞음
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {c.seeking.length > 0
                              ? `구하는 역할: ${c.seeking.join(", ")}`
                              : "구하는 역할 미정"}
                            {" · "}
                            {c.ago} 등록
                          </span>
                        </span>
                        <Go />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense
        fallback={
          <>
            <div className="bg-hero">
              <div className="mx-auto max-w-5xl px-6 pb-8 pt-8">
                <div className="h-9 w-72 animate-pulse rounded-lg bg-card/60" />
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-2xl bg-card/60"
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="mx-auto max-w-5xl px-6 py-8">
              <div className="h-48 animate-pulse rounded-2xl bg-muted" />
            </div>
          </>
        }
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
