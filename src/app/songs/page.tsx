import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { buildLabelMap, getOptionGroups } from "@/lib/songs";
import { ThemeToggle } from "@/components/theme-toggle";

type SongRow = {
  id: string;
  title: string;
  status_id: number;
  leader_id: string;
  created_at: string;
};
type Link2 = { song_id: string; option_id: number };
type ActiveMember = { song_id: string; user_id: string; user_display_name: string };
type Prof = { id: string; status: string };

const selectCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

async function SongList({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; genre?: string; role?: string }>;
}) {
  await requireAccess("member");
  const sp = await searchParams;
  const supabase = await createClient();

  const [groups, songsRes, genresRes, seekingRes, membersRes, profilesRes] =
    await Promise.all([
      getOptionGroups(),
      supabase
        .from("songs")
        .select("id, title, status_id, leader_id, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("song_genres").select("song_id, option_id"),
      supabase.from("song_seeking_roles").select("song_id, option_id"),
      supabase
        .from("song_members")
        .select("song_id, user_id, user_display_name")
        .eq("status", "active"),
      supabase.from("profiles").select("id, status"),
    ]);

  const labelOf = buildLabelMap(groups);
  const songs = (songsRes.data ?? []) as SongRow[];
  const genreLinks = (genresRes.data ?? []) as Link2[];
  const seekingLinks = (seekingRes.data ?? []) as Link2[];
  const members = (membersRes.data ?? []) as ActiveMember[];
  const profiles = (profilesRes.data ?? []) as Prof[];

  const fStatus = Number(sp.status) || 0;
  const fGenre = Number(sp.genre) || 0;
  const fRole = Number(sp.role) || 0;

  const filtered = songs.filter((s) => {
    if (fStatus && s.status_id !== fStatus) return false;
    if (
      fGenre &&
      !genreLinks.some((l) => l.song_id === s.id && l.option_id === fGenre)
    )
      return false;
    if (
      fRole &&
      !seekingLinks.some((l) => l.song_id === s.id && l.option_id === fRole)
    )
      return false;
    return true;
  });

  return (
    <>
      <form method="get" className="flex flex-wrap items-center gap-2">
        <select name="status" defaultValue={sp.status ?? ""} className={selectCls}>
          <option value="">상태 전체</option>
          {(groups.song_status ?? []).map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="genre" defaultValue={sp.genre ?? ""} className={selectCls}>
          <option value="">장르 전체</option>
          {(groups.song_genre ?? []).map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="role" defaultValue={sp.role ?? ""} className={selectCls}>
          <option value="">구하는 역할 전체</option>
          {(groups.song_role ?? []).map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          적용
        </button>
        <Link
          href="/songs"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          초기화
        </Link>
      </form>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">조건에 맞는 곡이 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((s) => {
            const active = members.filter((m) => m.song_id === s.id);
            const leaderProfile = profiles.find((p) => p.id === s.leader_id);
            const vacant =
              leaderProfile?.status !== "active" ||
              !active.some((m) => m.user_id === s.leader_id);
            const leaderName =
              active.find((m) => m.user_id === s.leader_id)?.user_display_name ??
              "알 수 없음";
            const genres = genreLinks
              .filter((l) => l.song_id === s.id)
              .map((l) => labelOf.get(l.option_id) ?? "?");
            const seeking = seekingLinks
              .filter((l) => l.song_id === s.id)
              .map((l) => labelOf.get(l.option_id) ?? "?");

            return (
              <li key={s.id}>
                <Link
                  href={`/songs/${s.id}`}
                  className="flex flex-col gap-2 rounded-md border border-border p-4 hover:bg-muted"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.title}</span>
                    <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
                      {labelOf.get(s.status_id) ?? "-"}
                    </span>
                    {vacant && (
                      <span className="rounded border border-border px-2 py-0.5 text-xs">
                        리더 공석
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    리더: {vacant ? "공석" : leaderName} · 참여자{" "}
                    {active.map((m) => m.user_display_name).join(", ") || "없음"}
                  </p>
                  {genres.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      장르: {genres.join(", ")}
                    </p>
                  )}
                  {seeking.length > 0 && (
                    <p className="text-sm">구하는 역할: {seeking.join(", ")}</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function SongsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; genre?: string; role?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">곡 목록</h1>
        <div className="flex items-center gap-4">
          <Link
            href="/songs/new"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            새 곡 만들기
          </Link>
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← 홈으로
          </Link>
        </div>
      </div>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <SongList searchParams={searchParams} />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
