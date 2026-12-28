import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { deadlineLabel, leadState } from "@/lib/leads";
import {
  Avatar,
  Icon,
  SectionHeading,
  StatusPill,
  btnPrimary,
} from "@/components/ui";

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

function LeadRow({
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
        className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/50"
      >
        <Avatar name={lead.created_by_name} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isNew && (
              <span className="rounded-full bg-point px-2 py-0.5 text-[11px] font-semibold text-point-foreground">
                NEW
              </span>
            )}
            <span className="truncate font-semibold">{lead.title}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {lead.created_by_name} · {dateOnly(lead.created_at)} 등록
            {lead.deadline_at && ` · 마감 ${dateOnly(lead.deadline_at)}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          {lead.submit_limit !== null && (
            <span className="text-xs text-muted-foreground">
              제출 {lead.submit_limit}곡
            </span>
          )}
          {songCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Icon name="note" size={13} />
              붙은 곡 {songCount}
            </span>
          )}
          <StatusPill tone={state === "open" ? "orange" : "gray"}>
            {deadlineLabel(lead, now)}
          </StatusPill>
        </div>
        <Icon
          name="arrow"
          size={14}
          className="hidden text-muted-foreground sm:block"
        />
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
        <SectionHeading icon="inbox" title="진행 중" count={open.length} />
        {open.length === 0 ? (
          <div className="surface flex items-center gap-4 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
              <Icon name="inbox" size={20} />
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold">
                진행 중인 리드가 없습니다.
              </p>
              <p className="text-xs text-muted-foreground">
                리드를 받으면 &quot;새 리드 등록&quot;으로 팀에 공유해 주세요.
              </p>
            </div>
          </div>
        ) : (
          <ul className="surface divide-y divide-border/70 overflow-hidden">
            {open.map((l) => (
              <LeadRow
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
        <details>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
            <Icon name="clock" size={17} className="text-muted-foreground" />
            마감·종료
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {done.length}
            </span>
          </summary>
          <ul className="surface mt-3 divide-y divide-border/70 overflow-hidden">
            {done.map((l) => (
              <LeadRow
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
    <main>
      <section className="bg-hero">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4 px-6 pb-7 pt-7">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">리드</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              들어온 리드를 확인하고, 마음에 드는 리드로 곡을 시작하세요.
            </p>
          </div>
          <Link href="/leads/new" className={btnPrimary}>
            <Icon name="plus" size={15} />새 리드 등록
          </Link>
        </div>
      </section>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8">
        <Suspense
          fallback={
            <div className="flex flex-col gap-3">
              <div className="h-6 w-32 animate-pulse rounded-md bg-muted" />
              <div className="h-40 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          <LeadList />
        </Suspense>
      </div>
    </main>
  );
}
