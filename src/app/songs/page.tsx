import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { buildLabelMap, getOptionGroups } from "@/lib/songs";
import { getInactiveIds } from "@/lib/inactive";
import { fetchAll } from "@/lib/fetch-all";
import { deadlineLabel, leadState } from "@/lib/leads";
import {
  SongBrowser,
  type FilterOption,
  type InitialFilters,
  type SongCard,
  type SortKey,
} from "@/components/song-browser";
import { Icon, btnPrimary } from "@/components/ui";

type SongRow = {
  id: string;
  title: string;
  status_id: number;
  leader_id: string;
  lead_id: number | null;
  created_at: string;
};
type Link2 = { song_id: string; option_id: number };
type MemberRow = {
  song_id: string;
  user_id: string;
  status: string;
  user_display_name: string;
};
type LeadMini = {
  id: number;
  deadline_at: string | null;
  closed_at: string | null;
};

type SearchParams = {
  q?: string;
  status?: string;
  genre?: string;
  role?: string;
  mine?: string;
  seeking?: string;
  vacant?: string;
  lead?: string;
  sort?: string;
};

const DAY = 24 * 60 * 60 * 1000;
// 곡 목록에는 진행 중인 참여 상태만 필요합니다 (나간 사람·거절 기록은 읽지 않음)
const OPEN_STATUSES = ["active", "invited", "requested"];

function timeAgo(iso: string, nowMs: number): string {
  const diff = Math.max(0, nowMs - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}일 전`;
  return new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

// 곡에 붙은 리드의 마감 정보만 읽습니다 (본문은 읽지 않음)
async function loadLeadMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  leadIds: number[]
): Promise<Map<number, LeadMini>> {
  const map = new Map<number, LeadMini>();
  if (leadIds.length === 0) return map;
  const { data } = await supabase
    .from("leads")
    .select("id, deadline_at, closed_at")
    .in("id", leadIds);
  for (const l of (data ?? []) as LeadMini[]) map.set(l.id, l);
  return map;
}

async function SongList({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { userId } = await requireAccess("member");
  const sp = await searchParams;
  const supabase = await createClient();

  const [groups, songs, genreLinks, seekingLinks, members] = await Promise.all([
    getOptionGroups(),
    fetchAll<SongRow>((from, to) =>
      supabase
        .from("songs")
        .select("id, title, status_id, leader_id, lead_id, created_at")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
    ),
    fetchAll<Link2>((from, to) =>
      supabase
        .from("song_genres")
        .select("song_id, option_id")
        .order("song_id")
        .order("option_id")
        .range(from, to)
    ),
    fetchAll<Link2>((from, to) =>
      supabase
        .from("song_seeking_roles")
        .select("song_id, option_id")
        .order("song_id")
        .order("option_id")
        .range(from, to)
    ),
    fetchAll<MemberRow>((from, to) =>
      supabase
        .from("song_members")
        .select("id, song_id, user_id, status, user_display_name")
        .in("status", OPEN_STATUSES)
        .order("id")
        .range(from, to)
    ),
  ]);

  const labelOf = buildLabelMap(groups);

  const leadIds = [
    ...new Set(
      songs.filter((s) => s.lead_id !== null).map((s) => s.lead_id as number)
    ),
  ];
  const [inactiveIds, leadMap] = await Promise.all([
    getInactiveIds(),
    loadLeadMap(supabase, leadIds),
  ]);
  const nowMs = Date.now();

  const cards: SongCard[] = songs.map((s) => {
    // 활동 중인 참여자 (비활성 계정은 inactiveIds로 이미 제외)
    const active = members.filter(
      (m) =>
        m.song_id === s.id &&
        m.status === "active" &&
        !inactiveIds.has(m.user_id)
    );
    // 리더가 활동 중인 참여자 목록에 없으면 공석
    const leaderRow = active.find((m) => m.user_id === s.leader_id);
    const vacant = !leaderRow;
    const leaderName = leaderRow?.user_display_name ?? null;

    const myRow = members.find(
      (m) =>
        m.song_id === s.id &&
        m.user_id === userId &&
        OPEN_STATUSES.includes(m.status)
    );

    const genreIds = genreLinks
      .filter((l) => l.song_id === s.id)
      .map((l) => l.option_id);
    const seekingIds = seekingLinks
      .filter((l) => l.song_id === s.id)
      .map((l) => l.option_id);

    // 리드 배지: 제목은 넣지 않고 마감 상태만 보여줍니다
    const lead = s.lead_id !== null ? leadMap.get(s.lead_id) : undefined;
    const isOpenLead = lead ? leadState(lead, nowMs) === "open" : false;

    return {
      id: s.id,
      title: s.title,
      statusId: s.status_id,
      statusLabel: labelOf.get(s.status_id) ?? "-",
      vacant,
      leaderName,
      participants: active.map((m) => m.user_display_name),
      genreIds,
      genres: genreIds.map((id) => labelOf.get(id) ?? "?"),
      seekingIds,
      seeking: seekingIds.map((id) => labelOf.get(id) ?? "?"),
      createdMs: new Date(s.created_at).getTime(),
      ago: timeAgo(s.created_at, nowMs),
      isNew: nowMs - new Date(s.created_at).getTime() < 7 * DAY,
      mine: (myRow?.status as SongCard["mine"]) ?? null,
      isLeader: !vacant && s.leader_id === userId,
      leadLabel:
        s.lead_id === null
          ? null
          : lead
            ? deadlineLabel(lead, nowMs)
            : "연결됨",
      leadOpen: isOpenLead,
      leadDeadlineMs:
        lead && isOpenLead && lead.deadline_at
          ? Date.parse(lead.deadline_at)
          : null,
    };
  });

  // 활성 항목이거나 이미 곡에서 쓰이는 항목만 칩으로 보여줍니다.
  const usedStatus = new Set(songs.map((s) => s.status_id));
  const usedGenre = new Set(genreLinks.map((l) => l.option_id));
  const usedRole = new Set(seekingLinks.map((l) => l.option_id));
  const pick = (
    list: { id: number; label: string; is_active: boolean }[] | undefined,
    used: Set<number>
  ): FilterOption[] =>
    (list ?? [])
      .filter((o) => o.is_active || used.has(o.id))
      .map((o) => ({ id: o.id, label: o.label }));

  const sortKey: SortKey =
    sp.sort === "old" || sp.sort === "title" || sp.sort === "deadline"
      ? sp.sort
      : "new";

  const initial: InitialFilters = {
    q: (sp.q ?? "").slice(0, 100),
    status: Number(sp.status) || 0,
    genre: Number(sp.genre) || 0,
    role: Number(sp.role) || 0,
    mine: sp.mine === "1",
    seeking: sp.seeking === "1",
    vacant: sp.vacant === "1",
    lead: sp.lead === "1",
    sort: sortKey,
  };

  return (
    <SongBrowser
      songs={cards}
      statuses={pick(groups.song_status, usedStatus)}
      genres={pick(groups.song_genre, usedGenre)}
      roles={pick(groups.song_role, usedRole)}
      initial={initial}
    />
  );
}

export default function SongsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4 px-6 pb-7 pt-7">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">곡 목록</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              참여할 곡을 찾거나 진행 상황을 확인하세요.
            </p>
          </div>
          <Link href="/songs/new" className={btnPrimary}>
            <Icon name="plus" size={15} />새 곡 만들기
          </Link>
        </div>
      </section>
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-8">
        <Suspense
          fallback={
            <div className="flex flex-col gap-4">
              <div className="h-11 animate-pulse rounded-2xl bg-muted" />
              <div className="h-8 w-2/3 animate-pulse rounded-full bg-muted" />
              <div className="h-56 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          <SongList searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
