import { createClient } from "@/lib/supabase/server";
import { buildLabelMap, getOptionGroups } from "@/lib/songs";
import { fetchAll } from "@/lib/fetch-all";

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
type AgreementRaw = {
  id: number;
  group_id: number;
  version_no: number;
  song_id: string;
  title: string;
};
type SampleRaw = {
  id: number;
  group_id: number;
  version_no: number;
  song_id: string;
  source_name: string;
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
const CHUNK = 200;
const MEMBER_COLUMNS = "id, song_id, user_id, status, user_display_name";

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

// 내가 이미 확인(동의)한 기록 id 모음. 요청 주소가 길어지지 않도록 200개씩 나눠 묻습니다.
async function myConfirmedIds(
  table: "song_agreement_confirms" | "song_sample_confirms",
  column: "agreement_id" | "sample_id",
  ids: number[],
  userId: string
): Promise<Set<number>> {
  const done = new Set<number>();
  if (ids.length === 0) return done;
  const supabase = await createClient();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .eq("user_id", userId)
      .in(column, part);
    if (error) throw new Error(`확인 기록을 불러오지 못했습니다: ${error.message}`);
    const rows = (data ?? []) as unknown as Record<string, number>[];
    for (const r of rows) done.add(r[column]);
  }
  return done;
}

// 숨김 처리된 기록은 목록에서 뺍니다.
// 일반 멤버에게는 숨김 기록이 DB 규칙(0006)으로 아예 보이지 않으므로 어드민만 확인합니다.
async function withoutHidden(
  type: "agreement" | "sample",
  rows: RecordRow[],
  isOwner: boolean
): Promise<RecordRow[]> {
  if (!isOwner || rows.length === 0) return rows;
  const supabase = await createClient();
  const groupIds = [...new Set(rows.map((r) => r.group_id))];
  const hidden = new Set<number>();
  await Promise.all(
    groupIds.map(async (groupId) => {
      const { data } = await supabase.rpc("is_record_hidden", {
        p_type: type,
        p_group: groupId,
      });
      if (data === true) hidden.add(groupId);
    })
  );
  return rows.filter((r) => !hidden.has(r.group_id));
}

// 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
export async function loadDashboard(
  userId: string,
  isOwner: boolean
): Promise<Dashboard> {
  const supabase = await createClient();

  const [groups, songs, myMembers, othersRequested, seekingLinks] =
    await Promise.all([
      getOptionGroups(),
      fetchAll<SongRow>((from, to) =>
        supabase
          .from("songs")
          .select("id, title, status_id, leader_id, created_at")
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to)
      ),
      // 내 참여 기록 전부
      fetchAll<MemberRow>((from, to) =>
        supabase
          .from("song_members")
          .select(MEMBER_COLUMNS)
          .eq("user_id", userId)
          .order("id")
          .range(from, to)
      ),
      // 남의 참여 요청 (내가 관리할 수 있는 곡의 것만 DB가 돌려줍니다)
      fetchAll<MemberRow>((from, to) =>
        supabase
          .from("song_members")
          .select(MEMBER_COLUMNS)
          .eq("status", "requested")
          .neq("user_id", userId)
          .order("id")
          .range(from, to)
      ),
      fetchAll<SeekRow>((from, to) =>
        supabase
          .from("song_seeking_roles")
          .select("song_id, option_id")
          .order("song_id")
          .order("option_id")
          .range(from, to)
      ),
    ]);

  const labelOf = buildLabelMap(groups);
  const songById = new Map(songs.map((s) => [s.id, s]));

  const openStatuses = ["active", "invited", "requested"];
  const mine = myMembers;
  const myActiveSongIds = new Set(
    mine.filter((m) => m.status === "active").map((m) => m.song_id)
  );
  const myOpenSongIds = new Set(
    mine.filter((m) => openStatuses.includes(m.status)).map((m) => m.song_id)
  );

  // 내가 이전에 고른 역할 (참여할 만한 곡 추천용)
  const myRoleIds = new Set<number>();
  const myMemberIds = mine.map((m) => m.id);
  for (let i = 0; i < myMemberIds.length; i += CHUNK) {
    const { data, error } = await supabase
      .from("song_member_roles")
      .select("member_id, option_id")
      .in("member_id", myMemberIds.slice(i, i + CHUNK));
    if (error) throw new Error(`역할 정보를 불러오지 못했습니다: ${error.message}`);
    for (const r of (data ?? []) as RoleRow[]) myRoleIds.add(r.option_id);
  }

  // 내가 참여 중인 곡의 합의·샘플 중 최신 버전
  let agreementRows: RecordRow[] = [];
  let sampleRows: RecordRow[] = [];
  const activeIds = [...myActiveSongIds];
  if (activeIds.length > 0) {
    const [agreementRaw, sampleRaw] = await Promise.all([
      fetchAll<AgreementRaw>((from, to) =>
        supabase
          .from("song_agreements")
          .select("id, group_id, version_no, song_id, title")
          .in("song_id", activeIds)
          .order("id")
          .range(from, to)
      ),
      fetchAll<SampleRaw>((from, to) =>
        supabase
          .from("song_samples")
          .select("id, group_id, version_no, song_id, source_name")
          .in("song_id", activeIds)
          .order("id")
          .range(from, to)
      ),
    ]);
    agreementRows = latestByGroup(agreementRaw);
    sampleRows = latestByGroup(
      sampleRaw.map((r) => ({
        id: r.id,
        group_id: r.group_id,
        version_no: r.version_no,
        song_id: r.song_id,
        title: r.source_name,
      }))
    );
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
      agreementRows.filter((r) => !agreementDone.has(r.id)),
      isOwner
    ),
    withoutHidden(
      "sample",
      sampleRows.filter((r) => !sampleDone.has(r.id)),
      isOwner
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

  for (const m of othersRequested) {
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
      pitchCount: 0,
      acceptedCount: 0,
    }));

  // ---- 참여할 만한 곡 ----
  const seekBySong = new Map<string, number[]>();
  for (const l of seekingLinks) {
    const list = seekBySong.get(l.song_id);
    if (list) list.push(l.option_id);
    else seekBySong.set(l.song_id, [l.option_id]);
  }

  const nowMs = Date.now();
  const candidates: Candidate[] = songs
    .filter((s) => !myOpenSongIds.has(s.id))
    .map((s) => {
      const seekIds = seekBySong.get(s.id) ?? [];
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
