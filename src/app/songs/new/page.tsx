import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, buildLabelMap, getOptionGroups } from "@/lib/songs";
import { deadlineLabel, leadState, type LeadRow } from "@/lib/leads";
import type { LeadChoice } from "@/components/lead-picker";
import { SongForm } from "@/components/song-form";
import { createSongAction } from "./actions";

type LeadForPick = Pick<
  LeadRow,
  "id" | "title" | "deadline_at" | "closed_at" | "tracks"
>;

async function NewSongContent({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string; track?: string }>;
}) {
  const sp = await searchParams;
  const { userId } = await requireAccess("member");
  const supabase = await createClient();

  const [groups, leadsRes] = await Promise.all([
    getOptionGroups(),
    supabase
      .from("leads")
      .select("id, title, deadline_at, closed_at, tracks")
      .is("closed_at", null)
      .order("deadline_at", { ascending: true, nullsFirst: false })
      .limit(100),
  ]);

  const statuses = activeOrKept(groups.song_status);
  const roles = activeOrKept(groups.song_role);
  const labels = buildLabelMap(groups);
  const now = Date.now();

  const choices: LeadChoice[] = ((leadsRes.data ?? []) as LeadForPick[])
    .filter((l) => leadState(l, now) === "open")
    .map((l) => ({
      id: l.id,
      title: l.title,
      deadline: deadlineLabel(l, now),
      tracks: (l.tracks ?? []).map((t) => ({
        no: t.no,
        title: t.title,
        concept: t.concept,
        genres: (t.genre_ids ?? [])
          .map((g) => labels.get(g))
          .filter((x): x is string => !!x),
        refs: (t.refs ?? []).map((r) => r.title),
      })),
    }));

  const picked = choices.find((c) => String(c.id) === sp.lead);
  const initialLead = picked ? String(picked.id) : "";
  const initialTrack =
    picked && picked.tracks.some((t) => String(t.no) === sp.track)
      ? String(sp.track)
      : "";

  return (
    <SongForm
      action={createSongAction}
      statuses={statuses}
      genres={activeOrKept(groups.song_genre)}
      seekingRoles={roles}
      myRoles={roles}
      leads={choices}
      initialLead={initialLead}
      initialTrack={initialTrack}
      initial={{
        title: "",
        statusId: String(statuses[0]?.id ?? ""),
        description: "",
        threadUrl: "",
        genreIds: [],
        seekingIds: [],
        references: [],
      }}
      submitLabel="곡 만들기"
      cancelHref="/songs"
      draftUserId={userId}
    />
  );
}

export default function NewSongPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string; track?: string }>;
}) {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-3xl px-6 pb-7 pt-7">
          <h1 className="text-2xl font-bold tracking-tight">새 곡 등록</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            제목만 정하면 바로 시작할 수 있어요. 나머지는 만든 뒤에 채워도
            돼요. 만든 사람이 첫 리더가 되고, 리더는 나중에 다른 참여자에게
            넘길 수 있어요.
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-6 py-8">
        <Suspense
          fallback={
            <div className="h-64 animate-pulse rounded-2xl bg-muted" />
          }
        >
          <NewSongContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
