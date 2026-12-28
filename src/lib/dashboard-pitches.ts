import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/fetch-all";

// 제출 후 이 기간(일)이 지나도 "제출됨" 상태면 홈에서 알립니다
const STALE_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const CHUNK = 200;

type PitchRow = {
  id: number;
  song_id: string;
  target_name: string;
  handler_id: string;
  submitted_on: string;
};
type EventRow = {
  id: number;
  pitch_id: number;
  event_type: string;
  created_at: string;
};

export type PitchTodo = {
  key: string;
  songId: string;
  targetName: string;
  days: number;
};
export type PitchCounts = { total: number; accepted: number };
export type PitchSummary = {
  countsBySong: Map<string, PitchCounts>;
  staleBySong: Map<string, PitchTodo[]>;
};

// 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
// songIds: 내가 참여 중인 곡 / leaderSongIds: 그중 내가 리더인 곡
export async function loadPitchSummary(
  userId: string,
  songIds: string[],
  leaderSongIds: Set<string>
): Promise<PitchSummary> {
  const countsBySong = new Map<string, PitchCounts>();
  const staleBySong = new Map<string, PitchTodo[]>();
  if (songIds.length === 0) return { countsBySong, staleBySong };

  const supabase = await createClient();

  // 본문(스냅샷)은 읽지 않고 필요한 열만 읽습니다
  const pitches: PitchRow[] = [];
  for (let i = 0; i < songIds.length; i += CHUNK) {
    const part = songIds.slice(i, i + CHUNK);
    const rows = await fetchAll<PitchRow>((from, to) =>
      supabase
        .from("song_pitches")
        .select("id, song_id, target_name, handler_id, submitted_on")
        .in("song_id", part)
        .order("id")
        .range(from, to)
    );
    pitches.push(...rows);
  }
  if (pitches.length === 0) return { countsBySong, staleBySong };

  // 상태는 이벤트로 쌓이므로 피칭 번호로만 이벤트를 읽습니다
  const events: EventRow[] = [];
  const pitchIds = pitches.map((p) => p.id);
  for (let i = 0; i < pitchIds.length; i += CHUNK) {
    const part = pitchIds.slice(i, i + CHUNK);
    const rows = await fetchAll<EventRow>((from, to) =>
      supabase
        .from("song_pitch_events")
        .select("id, pitch_id, event_type, created_at")
        .in("pitch_id", part)
        .order("id")
        .range(from, to)
    );
    events.push(...rows);
  }

  // 피칭별로 "메모를 뺀 가장 최근 상태 이벤트"를 찾습니다 (id가 큰 것이 최근)
  const lastStatus = new Map<number, EventRow>();
  for (const e of events) {
    if (e.event_type === "note") continue;
    const cur = lastStatus.get(e.pitch_id);
    if (!cur || e.id > cur.id) lastStatus.set(e.pitch_id, e);
  }

  const nowMs = Date.now();
  for (const p of pitches) {
    const last = lastStatus.get(p.id);
    // 상태 이벤트가 없으면 "제출됨" (제출일 기준)
    const status = last?.event_type ?? "submitted";

    const counts = countsBySong.get(p.song_id) ?? { total: 0, accepted: 0 };
    counts.total += 1;
    if (status === "accepted") counts.accepted += 1;
    countsBySong.set(p.song_id, counts);

    if (status !== "submitted") continue;
    // 알림 대상: 그 피칭의 진행자, 또는 그 곡의 리더
    if (p.handler_id !== userId && !leaderSongIds.has(p.song_id)) continue;

    // 기준 시각: "제출됨"으로 되돌린 기록이 있으면 그 시각, 없으면 제출일(한국 시간 0시)
    const sinceMs = last
      ? Date.parse(last.created_at)
      : Date.parse(`${p.submitted_on}T00:00:00+09:00`);
    const days = Math.floor((nowMs - sinceMs) / DAY);
    if (days < STALE_DAYS) continue;

    const list = staleBySong.get(p.song_id) ?? [];
    list.push({
      key: `pitch-${p.id}`,
      songId: p.song_id,
      targetName: p.target_name,
      days,
    });
    staleBySong.set(p.song_id, list);
  }

  return { countsBySong, staleBySong };
}
