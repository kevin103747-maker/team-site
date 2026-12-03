import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { deadlineLabel, leadState } from "@/lib/leads";

type Row = {
  id: number;
  title: string;
  deadline_at: string | null;
  closed_at: string | null;
  submit_limit: number | null;
  created_by_name: string;
  created_at: string;
};

const LIMIT = 200;

function dateOnly(value: string): string {
  return new Date(value).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

function Badge({
  children,
  strong,
}: {
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <span
      className={
        "rounded-full px-2 py-0.5 text-xs " +
        (strong
          ? "bg-accent font-medium text-accent-foreground"
          : "border border-border text-muted-foreground")
      }
    >
      {children}
    </span>
  );
}

function LeadCard({
  lead,
  isNew,
  songCount,
  now,
}: {
  lead: Row;
  isNew: boolean;
  songCount: number;
  now: number;
}) {
  const state = leadState(lead, now);
  return (
    <li>
      <Link
        href={`/leads/${lead.id}`}
        className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/40"
      >
        <div className="flex flex-wrap items-center gap-2">
          {isNew && <Badge strong>NEW</Badge>}
          <Badge strong={state === "open"}>{deadlineLabel(lead, now)}</Badge>
          {lead.submit_limit !== null && (
            <Badge>제출 {lead.submit_limit}곡</Badge>
          )}
          {songCount > 0 && <Badge>붙은 곡 {songCount}</Badge>}
        </div>
        <p className="font-semibold">{lead.title}</p>
        <p className="text-xs text-muted-foreground">
          {lead.created_by_name} · {dateOnly(lead.created_at)} 등록
          {lead.deadline_at && ` · 마감 ${dateOnly(lead.deadline_at)}`}
        </p>
      </Link>
    </li>
  );
}

async function LeadList() {
  const { userId } = await requireAccess("member");
  const supabase = await createClient();

  // 본문(최대 2만 자)은 목록에서 읽지 않습니다
  const [leadsRes, viewsRes, songsRes] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "id, title, deadline_at, closed_at, submit_limit, created_by_name, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase.from("lead_views").select("lead_id").eq("user_id", userId),
    supabase.from("songs").select("lead_id").not("lead_id", "is", null),
  ]);

  const leads = (leadsRes.data ?? []) as Row[];
  const seen = new Set(
    ((viewsRes.data ?? []) as { lead_id: number }[]).map((r) => r.lead_id)
  );
  const songCount = new Map<number, number>();
  for (const s of (songsRes.data ?? []) as { lead_id: number }[]) {
    songCount.set(s.lead_id, (songCount.get(s.lead_id) ?? 0) + 1);
  }

  const now = Date.now();
  const open = leads
    .filter((l) => leadState(l, now) === "open")
    .sort((a, b) => {
      const da = a.deadline_at ? Date.parse(a.deadline_at) : Infinity;
      const db = b.deadline_at ? Date.parse(b.deadline_at) : Infinity;
      return da === db ? b.id - a.id : da - db;
    });
  const done = leads.filter((l) => leadState(l, now) !== "open");

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">진행 중 ({open.length})</h2>
        {open.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            진행 중인 리드가 없습니다. 리드를 받으면 &quot;새 리드 등록&quot;으로
            팀에 공유해 주세요.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {open.map((l) => (
              <LeadCard
                key={l.id}
                lead={l}
                isNew={!seen.has(l.id)}
                songCount={songCount.get(l.id) ?? 0}
                now={now}
              />
            ))}
          </ul>
        )}
      </section>

      {done.length > 0 && (
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer text-lg font-semibold">
            마감·종료 ({done.length})
          </summary>
          <ul className="mt-3 flex flex-col gap-3">
            {done.map((l) => (
              <LeadCard
                key={l.id}
                lead={l}
                isNew={!seen.has(l.id)}
                songCount={songCount.get(l.id) ?? 0}
                now={now}
              />
            ))}
          </ul>
        </details>
      )}

      {leads.length >= LIMIT && (
        <p className="text-xs text-muted-foreground">
          최근 {LIMIT}개까지만 표시합니다.
        </p>
      )}
    </>
  );
}

export default function LeadsPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">리드</h1>
          <p className="text-sm text-muted-foreground">
            들어온 리드를 확인하고, 마음에 드는 리드로 곡을 시작하세요.
          </p>
        </div>
        <Link
          href="/leads/new"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          새 리드 등록
        </Link>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            <div className="h-20 animate-pulse rounded-xl bg-muted" />
            <div className="h-20 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <LeadList />
      </Suspense>
    </main>
  );
}
