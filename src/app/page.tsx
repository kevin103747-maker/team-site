import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";
import { loadDashboard } from "@/lib/dashboard";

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
  const { todos, mySongs, candidates } = await loadDashboard(userId);

  const shownTodos = todos.slice(0, MAX_TODOS);
  const hiddenTodoCount = todos.length - shownTodos.length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">
          안녕하세요, <strong>{profile.display_name}</strong> 님{" "}
          <span className="ml-1 rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
            {roleLabel[profile.role]}
          </span>
        </p>
        <Link
          href="/songs/new"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          새 곡 등록
        </Link>
      </div>

      <section className={cardCls}>
        <SectionTitle title="확인할 것" count={todos.length} />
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
        <SectionTitle title="내 곡" />
        {mySongs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            아직 참여 중인 곡이 없습니다. 아래에서 참여할 곡을 찾아보세요.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {mySongs.map((s) => (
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
