import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

// 멤버 관리 화면에서, 이 멤버가 리더인 곡을 알려 줍니다.
export async function LedSongsNote({
  userId,
  status,
}: {
  userId: string;
  status: string;
}) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("songs")
    .select("id, title")
    .eq("leader_id", userId)
    .order("created_at", { ascending: false });
  const songs = (data ?? []) as { id: string; title: string }[];
  if (songs.length === 0) return null;

  const active = status === "active";

  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-orange-100 p-3 text-xs text-orange-900 dark:bg-orange-400/15 dark:text-orange-100">
      <p className="font-semibold">
        {active
          ? `이 멤버는 ${songs.length}개 곡의 리더입니다.`
          : `리더가 비활성이라 공석인 곡이 ${songs.length}개 있습니다.`}
      </p>
      <p className="opacity-80">
        {active
          ? "비활성화하면 아래 곡이 \"리더 공석\"이 됩니다. 비활성화하기 전에 곡 페이지의 \"참여\" 탭에서 새 리더를 지정하는 것을 권장합니다."
          : "곡 페이지의 \"참여\" 탭에서 새 리더를 지정해 주세요."}
      </p>
      <ul className="flex flex-col gap-0.5">
        {songs.map((s) => (
          <li key={s.id}>
            <Link
              href={`/songs/${s.id}?tab=members`}
              className="underline underline-offset-2"
            >
              {s.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
