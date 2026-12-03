import { Suspense } from "react";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, getOptionGroups } from "@/lib/songs";
import { SongForm } from "@/components/song-form";
import { createSongAction } from "./actions";

async function NewSongContent() {
  await requireAccess("member");
  const groups = await getOptionGroups();

  const statuses = activeOrKept(groups.song_status);
  const roles = activeOrKept(groups.song_role);

  return (
    <SongForm
      action={createSongAction}
      statuses={statuses}
      genres={activeOrKept(groups.song_genre)}
      seekingRoles={roles}
      myRoles={roles}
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
    />
  );
}

export default function NewSongPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">새 곡 만들기</h1>
        <p className="text-sm text-muted-foreground">
          곡을 만든 사람이 첫 리더이자 첫 참여자가 됩니다. 리더는 나중에 다른
          참여자에게 넘길 수 있습니다.
        </p>
      </div>
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}
      >
        <NewSongContent />
      </Suspense>
    </main>
  );
}
