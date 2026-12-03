import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, getOptionGroups } from "@/lib/songs";
import { SongForm } from "@/components/song-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { updateSongAction } from "./actions";

type SongRow = {
  id: string;
  title: string;
  status_id: number;
  description: string;
  thread_url: string | null;
  leader_id: string;
};

async function EditContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId, profile } = await requireAccess("member");
  const supabase = await createClient();

  const { data } = await supabase
    .from("songs")
    .select("id, title, status_id, description, thread_url, leader_id")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const song = data as SongRow;

  if (profile.role !== "owner" && song.leader_id !== userId) {
    redirect(`/songs/${id}`);
  }

  const [groups, genresRes, seekingRes, refsRes] = await Promise.all([
    getOptionGroups(),
    supabase.from("song_genres").select("option_id").eq("song_id", id),
    supabase.from("song_seeking_roles").select("option_id").eq("song_id", id),
    supabase
      .from("song_references")
      .select("title, url, note")
      .eq("song_id", id)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  const genreIds = ((genresRes.data ?? []) as { option_id: number }[]).map(
    (r) => r.option_id
  );
  const seekingIds = ((seekingRes.data ?? []) as { option_id: number }[]).map(
    (r) => r.option_id
  );
  const refs = (refsRes.data ?? []) as {
    title: string;
    url: string | null;
    note: string;
  }[];

  return (
    <SongForm
      action={updateSongAction}
      statuses={activeOrKept(groups.song_status, [song.status_id])}
      genres={activeOrKept(groups.song_genre, genreIds)}
      seekingRoles={activeOrKept(groups.song_role, seekingIds)}
      initial={{
        songId: song.id,
        title: song.title,
        statusId: String(song.status_id),
        description: song.description,
        threadUrl: song.thread_url ?? "",
        genreIds: genreIds.map(String),
        seekingIds: seekingIds.map(String),
        references: refs.map((r) => ({
          title: r.title,
          url: r.url ?? "",
          note: r.note,
        })),
      }}
      submitLabel="저장"
      cancelHref={`/songs/${song.id}`}
    />
  );
}

export default function EditSongPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">곡 정보 수정</h1>
        <Link
          href="/songs"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← 곡 목록
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        수정할 때마다 이전 값과 새 값이 활동 로그에 남습니다.
      </p>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <EditContent params={params} />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
