import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";
import { loadDashboard } from "@/lib/dashboard";
import { loadLeadItems } from "@/lib/dashboard-leads";
import { loadPitchSummary } from "@/lib/dashboard-pitches";

const cardCls =
  "flex flex-col gap-3 rounded-xl border border-border bg-card p-5";
const chipCls =
  "rounded border border-border px-2 py-0.5 text-xs text-muted-foreground";
const MAX_TODOS = 8;

function SectionTitle({
  title,
  count,
}: {
  title: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="font-semibold">{title}</h2>
      {count !== undefined && count > 0 && (
        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
          {count}
        </span>
      )}
    </div>
  );
}

async function HomeContent() {
  const { userId, profile } = await requireAccess("member");
  const [{ todos, mySongs, candidates }, leadSummary] = await Promise.all([
    loadDashboard(userId, profile.role === "owner"),
    loadLeadItems(userId),
  ]);

  // 피칭 현황: 내가 참여 중인 곡만 조회합니다
  const mySongIds = mySongs.map((s) => s.id);
  const myLeaderSongIds = new Set(
    mySongs.filter((s) => s.isLeader).map((s) => s.id)
  );
  const pitchSummary = await loadPitchSummary(
    userId,
    mySongIds,
    myLeaderSongIds
  );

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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">
          안녕하세요, <strong>{profile.display_name}</strong> 님{" "}
          <span className="ml-1 rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
            {roleLabel[profile.role]}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/leads/new"
            className="rounded-md border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            새 리드 등록
          </Link>
          <Link
            href="/songs/new"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            새 곡 등록
          </Link>
        </div>
      </div>

      <section className={cardCls}>
        <SectionTitle title="확인할 것" count={allTodos.length} />
        {shownTodos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            지금 확인할 항목이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {shownTodos.map((t) => (
              <li key={t.key}>
                <Link
                  href={t.href}
                  className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 hover:bg-muted"
                >
                  <span className="shrink-0 rounded border border-border px-2 py-0.5 text-xs">
                    {t.label}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">
                      {t.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t.detail}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hiddenTodoCount > 0 && (
          <p className="text-xs text-muted-foreground">
            외 {hiddenTodoCount}건은 각 곡 페이지에서 확인할 수 있습니다.
          </p>
        )}
      </section>

      <section className={cardCls}>
        <SectionTitle title="진행 중인 리드" />
        {leadSummary.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            진행 중인 리드가 없습니다. 리드를 받으면 &quot;새 리드 등록&quot;으로
            팀에 공유해 주세요.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {leadSummary.items.map((l) => (
              <li key={l.id}>
                <Link
                  href={`/leads/${l.id}`}
                  className="-mx-2 flex flex-wrap items-center gap-2 rounded-md px-2 py-3 hover:bg-muted"
                >
                  {l.isNew && (
                    <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                      NEW
                    </span>
                  )}
                  <span className="text-sm font-medium">{l.title}</span>
                  <span
                    className={
                      l.urgent
                        ? "rounded border border-foreground/60 px-2 py-0.5 text-xs font-medium"
                        : chipCls
                    }
                  >
                    {l.label}
                  </span>
                  {l.songCount > 0 && (
                    <span className={chipCls}>붙은 곡 {l.songCount}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div>
          <Link
            href="/leads"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            리드 전체 보기
            {leadSummary.openCount > leadSummary.items.length &&
              ` (진행 중 ${leadSummary.openCount}개)`}{" "}
            →
          </Link>
        </div>
      </section>

      <section className={cardCls}>
        <SectionTitle title="내 곡" />
        {mySongsWithPitch.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            아직 참여 중인 곡이 없습니다. 아래에서 참여할 곡을 찾아보세요.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {mySongsWithPitch.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/songs/${s.id}`}
                  className="-mx-2 flex flex-wrap items-center gap-2 rounded-md px-2 py-3 hover:bg-muted"
                >
                  <span className="text-sm font-medium">{s.title}</span>
                  <span className={chipCls}>{s.statusLabel}</span>
                  {s.isLeader && (
                    <span className="rounded border border-border px-2 py-0.5 text-xs">
                      리더
                    </span>
                  )}
                  {s.pitchCount > 0 && (
                    <span className={chipCls}>
                      피칭 {s.pitchCount}
                      {s.acceptedCount > 0 && ` · 채택 ${s.acceptedCount}`}
                    </span>
                  )}
                  {s.todoCount > 0 && (
                    <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                      확인 {s.todoCount}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardCls}>
        <SectionTitle title="참여할 만한 곡" />
        {candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            지금 참여자를 구하는 곡이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {candidates.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/songs/${c.id}`}
                  className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-3 hover:bg-muted"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{c.title}</span>
                    <span className={chipCls}>{c.statusLabel}</span>
                    {c.isNew && (
                      <span className="rounded border border-border px-2 py-0.5 text-xs">
                        신규
                      </span>
                    )}
                    {c.roleMatch && (
                      <span className="rounded border border-dashed border-foreground/50 px-2 py-0.5 text-xs">
                        내가 고른 역할과 일치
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
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div>
          <Link
            href="/songs"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            곡 목록 전체 보기 →
          </Link>
        </div>
      </section>
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
