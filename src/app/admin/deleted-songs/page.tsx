import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/songs";
import { AdminShell } from "@/components/admin-shell";
import { InlineAction } from "@/components/inline-action";
import { SectionHeading, btnSecondary } from "@/components/ui";
import { restoreSongAction } from "@/app/songs/[id]/delete-actions";

type DeletedSong = {
  id: string;
  title: string;
  leader_name: string | null;
  deleted_at: string;
  deleted_by_name: string | null;
  delete_reason: string | null;
};

async function DeletedList() {
  await requireAccess("owner");
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("deleted_songs");
  if (error) {
    throw new Error(`삭제된 곡을 불러오지 못했습니다: ${error.message}`);
  }
  const rows = (data ?? []) as DeletedSong[];

  return (
    <section className="surface flex flex-col gap-4 p-5">
      <SectionHeading icon="file" title={`삭제된 곡 ${rows.length}개`} />
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">삭제된 곡이 없습니다.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border/70">
          {rows.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate text-sm font-medium">{s.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(s.deleted_at)} · 삭제한 사람{" "}
                  {s.deleted_by_name ?? "-"} · 리더 {s.leader_name ?? "-"}
                </p>
                {s.delete_reason && (
                  <p className="text-xs text-muted-foreground">
                    사유: {s.delete_reason}
                  </p>
                )}
              </div>
              <InlineAction action={restoreSongAction}>
                <input type="hidden" name="song" value={s.id} />
                <button type="submit" className={btnSecondary}>
                  복원
                </button>
              </InlineAction>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        복원하면 곡은 목록으로 돌아오지만, 삭제할 때 풀린 리드 연결은 돌아오지
        않습니다. 필요하면 곡 리더가 다시 연결해야 합니다.
        {rows.length >= 200 && " 최근 200개까지만 표시합니다."}
      </p>
    </section>
  );
}

export default function DeletedSongsPage() {
  return (
    <AdminShell
      title="삭제된 곡"
      desc="삭제된 곡은 목록에서 보이지 않지만 기록은 그대로 보관됩니다. 복원은 어드민만 할 수 있습니다."
    >
      <Suspense
        fallback={<div className="h-32 animate-pulse rounded-2xl bg-muted" />}
      >
        <DeletedList />
      </Suspense>
    </AdminShell>
  );
}
