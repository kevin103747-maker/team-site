import { createClient } from "@/lib/supabase/server";
import { deadlineLabel, leadState } from "@/lib/leads";

type Row = {
  id: number;
  title: string;
  deadline_at: string | null;
  closed_at: string | null;
};

export type LeadItem = {
  id: number;
  title: string;
  label: string;
  urgent: boolean;
  isNew: boolean;
  songCount: number;
};

export type LeadSummary = {
  items: LeadItem[];
  openCount: number;
};

const DAY = 24 * 60 * 60 * 1000;
const SHOW = 4;

// 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
export async function loadLeadItems(userId: string): Promise<LeadSummary> {
  const supabase = await createClient();

  // 본문은 읽지 않고, 진행 중인 리드의 제목·마감만 가져옵니다
  const { data } = await supabase
    .from("leads")
    .select("id, title, deadline_at, closed_at")
    .is("closed_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  const now = Date.now();
  const open = ((data ?? []) as Row[]).filter(
    (l) => leadState(l, now) === "open"
  );
  if (open.length === 0) return { items: [], openCount: 0 };

  open.sort((a, b) => {
    const da = a.deadline_at ? Date.parse(a.deadline_at) : Infinity;
    const db = b.deadline_at ? Date.parse(b.deadline_at) : Infinity;
    return da === db ? b.id - a.id : da - db;
  });
  const shown = open.slice(0, SHOW);
  const ids = shown.map((l) => l.id);

  const [viewsRes, songsRes] = await Promise.all([
    supabase
      .from("lead_views")
      .select("lead_id")
      .eq("user_id", userId)
      .in("lead_id", ids),
    supabase.from("songs").select("lead_id").in("lead_id", ids),
  ]);

  const seen = new Set(
    ((viewsRes.data ?? []) as { lead_id: number }[]).map((r) => r.lead_id)
  );
  const songCount = new Map<number, number>();
  for (const s of (songsRes.data ?? []) as { lead_id: number }[]) {
    songCount.set(s.lead_id, (songCount.get(s.lead_id) ?? 0) + 1);
  }

  return {
    openCount: open.length,
    items: shown.map((l) => ({
      id: l.id,
      title: l.title,
      label: deadlineLabel(l, now),
      urgent:
        l.deadline_at !== null && Date.parse(l.deadline_at) - now < 3 * DAY,
      isNew: !seen.has(l.id),
      songCount: songCount.get(l.id) ?? 0,
    })),
  };
}
