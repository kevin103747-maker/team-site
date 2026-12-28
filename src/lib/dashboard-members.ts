import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/fetch-all";

type Row = { id: number; song_id: string; user_display_name: string };

const CHUNK = 200;

// 내가 참여 중인 곡들의 참여자 이름(활동 중인 사람만)을 곡별로 모아 돌려줍니다.
// 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
export async function loadSongMembers(
  songIds: string[]
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (songIds.length === 0) return result;

  const supabase = await createClient();
  for (let i = 0; i < songIds.length; i += CHUNK) {
    const part = songIds.slice(i, i + CHUNK);
    const rows = await fetchAll<Row>((from, to) =>
      supabase
        .from("song_members")
        .select("id, song_id, user_display_name")
        .eq("status", "active")
        .in("song_id", part)
        .order("id")
        .range(from, to)
    );
    for (const r of rows) {
      const list = result.get(r.song_id);
      if (list) list.push(r.user_display_name);
      else result.set(r.song_id, [r.user_display_name]);
    }
  }
  return result;
}
