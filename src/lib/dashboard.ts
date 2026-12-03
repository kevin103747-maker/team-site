import { createClient } from "@/lib/supabase/server";
import { buildLabelMap, getOptionGroups } from "@/lib/songs";

type SongRow = {
  id: string;
  title: string;
  status_id: number;
  leader_id: string;
  created_at: string;
};
type MemberRow = {
  id: number;
  song_id: string;
  user_id: string;
  status: string;
  user_display_name: string;
  created_at: string;
};
type SeekRow = { song_id: string; option_id: number };
type RoleRow = { member_id: number; option_id: number };
type RecordRow = {
  id: number;
  group_id: number;
  version_no: number;
  song_id: string;
  title: string;
};

export type TodoItem = {
  key: string;
  href: string;
  label: string;
  title: string;
  detail: string;
};
export type MySong = {
  id: string;
  title: string;
  statusLabel: string;
  isLeader: boolean;
  todoCount: number;
};
export type Candidate = {
  id: string;
  title: string;
  statusLabel: string;
  seeking: string[];
  roleMatch: boolean;
  isNew: boolean;
  ago: string;
};
export type Dashboard = {
  todos: TodoItem[];
  mySongs: MySong[];
  candidates: Candidate[];
};

const DAY = 24 * 60 * 60 * 1000;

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

// 같은 기록(group_id)의 여러 버전 중 가장 새 버전만 남깁니다.
function latestByGroup(rows: RecordRow[]): RecordRow[] {
  const map = new Map<number, RecordRow>();
  for (const row of rows) {
    const current = map.get(row.group_id);
    if (!current || row.version_no > current.version_no) {
      map.set(row.group_id, row);
    }
  }
  return [...map.values()];
}

// 내가 이미 확인(동의)한 기록 id 모음
async function myConfirmedIds(
  table: "song_agreement_confirms" | "song_sample_confirms",
  column: "agreement_id" | "sample_id",
  ids: number[],
  userId: string
): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const supabase = await createClient();
  const { data } = await supabase
    .from(table)
    .select(column)
    .eq("user_id", userId)
    .in(column, ids);
  const rows = (data ?? []) as unknown as Record<string, number>[];
  return new Set(rows.map((r) => r[column]));
}

// 숨김 처리된 기록은 목록에서 뺍니다.
async function withoutHidden(
  type: "agreement" | "sample",
  rows: RecordRow[]
): Promise<RecordRow[]> {
  if (rows.length === 0) return rows;
  const supabase = await createClient();
  const checked = await Promise.all(
    rows.map(async (row) => {
      const { data } = await supabase.rpc("is_record_hidden", {
        p_type: type,
        p_group: row.group_id,
      });
      return data === true ? null : row;
    })
  );
  return checked.filter((row): row is RecordRow => row !== null);
}

// 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
export async function loadDashboard(userId: string): Promise<Dashboard> {
  const supabase = await createClient();

  const [groups, songsRes, membersRes, seekingRes] = await Promise.all([
    getOptionGroups(),
    supabase
      .from("songs")
      .select("id, title, status_id, leader_id, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("song_members")
      .select("id, song_id, user_id, status, user_display_name, created_at"),
    supabase.from("song_seeking_roles").select("song_id, option_id"),
  ]);

  const labelOf = buildLabelMap(groups);
  const songs = (songsRes.data ?? []) as SongRow[];
  const members = (membersRes.data ?? []) as MemberRow[];
  const seekingLinks = (seekingRes.data ?? []) as SeekRow[];
  const songById = new Map(songs.map((s) => [s.id, s]));

  const openStatuses = ["active", "invited", "requested"];
  const mine = members.filter((m) => m.user_id === userId);
  const myActiveSongIds = new Set(
    mine.filter((m) => m.status === "active").map((m) => m.song_id)
  );
  const myOpenSongIds = new Set(
    mine.filter((m) => openStatuses.includes(m.status)).map((m) => m.song_id)
  );

  // 내가 이전에 고른 역할 (참여할 만한 곡 추천용)
  let myRoleIds = new Set<number>();
  if (mine.length > 0) {
    const { data } = await supabase
      .from("song_member_roles")
      .select("member_id, option_id")
      .in(
        "member_id",
        mine.map((m) => m.id)
      );
    myRoleIds = new Set(((data ?? []) as RoleRow[]).map((r) => r.option_id));
  }

  // 내가 참여 중인 곡의 합의·샘플 중 최신 버전
  let agreementRows: RecordRow[] = [];
  let sampleRows: RecordRow[] = [];
  const activeIds = [...myActiveSongIds];
  if (activeIds.length > 0) {
    const [agreementRes, sampleRes] = await Promise.all([
      supabase
        .from("song_agreements")
        .select("id, group_id, version_no, song_id, title")
        .in("song_id", activeIds),
      supabase
        .from("song_samples")
        .select("id, group_id, version_no, song_id, title:source_name")
        .in("song_id", activeIds),
    ]);
    agreementRows = latestByGroup((agreementRes.data ?? []) as RecordRow[]);
    sampleRows = latestByGroup((sampleRes.data ?? []) as RecordRow[]);
  }

  const [agreementDone, sampleDone] = await Promise.all([
    myConfirmedIds(
      "song_agreement_confirms",
      "agreement_id",
      agreementRows.map((r) => r.id),
      userId
    ),
    myConfirmedIds(
      "song_sample_confirms",
      "sample_id",
      sampleRows.map((r) => r.id),
      userId
    ),
  ]);

  const [pendingAgreements, pendingSamples] = await Promise.all([
    withoutHidden(
      "agreement",
      agreementRows.filter((r) => !agreementDone.has(r.id))
    ),
    withoutHidden(
      "sample",
      sampleRows.filter((r) => !sampleDone.has(r.id))
    ),
  ]);

  // ---- 확인할 것 ----
  const todos: TodoItem[] = [];
  const todoCountBySong = new Map<string, number>();
  const addTodo = (songId: string, item: TodoItem) => {
    todos.push(item);
    todoCountBySong.set(songId, (todoCountBySong.get(songId) ?? 0) + 1);
  };

  for (const m of mine.filter((m) => m.status === "invited")) {
    const song = songById.get(m.song_id);
    if (!song) continue;
    addTodo(song.id, {
      key: `invite-${m.id}`,
      href: `/songs/${song.id}?tab=members`,
      label: "초대",
      title: song.title,
      detail: "참여 초대가 왔습니다.",
    });
  }

  // 요청 행은 내가 관리할 수 있는 곡(리더·어드민)과 내 요청만 보입니다. 내 요청은 제외.
  for (const m of members.filter(
    (m) => m.status === "requested" && m.user_id !== userId
  )) {
    const song = songById.get(m.song_id);
    if (!song) continue;
    addTodo(song.id, {
      key: `request-${m.id}`,
      href: `/songs/${song.id}?tab=members`,
      label: "참여 요청",
      title: song.title,
      detail: `${m.user_display_name} 님이 참여를 요청했습니다.`,
    });
  }

  for (const r of pendingAgreements) {
    const song = songById.get(r.song_id);
    if (!song) continue;
    addTodo(song.id, {
      key: `agreement-${r.id}`,
      href: `/songs/${song.id}?tab=agreements`,
      label: "합의",
      title: `${song.title} · ${r.title}`,
      detail: "내 동의가 필요합니다.",
    });
  }

  for (const r of pendingSamples) {
    const song = songById.get(r.song_id);
    if (!song) continue;
    addTodo(song.id, {
      key: `sample-${r.id}`,
      href: `/songs/${song.id}?tab=samples`,
      label: "샘플",
      title: `${song.title} · ${r.title}`,
      detail: "사실 확인이 필요합니다.",
    });
  }

  // ---- 내 곡 ----
  const mySongs: MySong[] = songs
    .filter((s) => myActiveSongIds.has(s.id))
    .map((s) => ({
      id: s.id,
      title: s.title,
      statusLabel: labelOf.get(s.status_id) ?? "-",
      isLeader: s.leader_id === userId,
      todoCount: todoCountBySong.get(s.id) ?? 0,
    }));

  // ---- 참여할 만한 곡 ----
  const nowMs = Date.now();
  const candidates: Candidate[] = songs
    .filter((s) => !myOpenSongIds.has(s.id))
    .map((s) => {
      const seekIds = seekingLinks
        .filter((l) => l.song_id === s.id)
        .map((l) => l.option_id);
      return {
        id: s.id,
        title: s.title,
        statusLabel: labelOf.get(s.status_id) ?? "-",
        seeking: seekIds.map((id) => labelOf.get(id) ?? "?"),
        roleMatch: seekIds.some((id) => myRoleIds.has(id)),
        isNew: nowMs - new Date(s.created_at).getTime() < 7 * DAY,
        ago: timeAgo(s.created_at, nowMs),
      };
    })
    .filter((c) => c.seeking.length > 0 || c.isNew)
    .sort((a, b) => {
      if (a.roleMatch !== b.roleMatch) return a.roleMatch ? -1 : 1;
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      return 0;
    })
    .slice(0, 6);

  return { todos, mySongs, candidates };
}
