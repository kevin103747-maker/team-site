"use client";

import { ActionForm } from "@/components/action-form";
import { deleteSongAction } from "@/app/songs/[id]/delete-actions";

export function DeleteSongForm({
  songId,
  isOwner,
}: {
  songId: string;
  isOwner: boolean;
}) {
  return (
    <details className="text-sm">
      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
        곡을 잘못 만들었나요? 삭제하기
      </summary>
      <div className="surface mt-3 flex max-w-xl flex-col gap-3 p-4">
        <p>
          삭제하면 곡 목록과 홈에서 사라지고, 연결된 리드와의 연결도 풀려요.
          기록은 지워지지 않고 어드민이 보관해요. 되돌리려면 어드민에게
          요청해야 해요.
        </p>
        <p className="text-xs text-muted-foreground">
          {isOwner
            ? "어드민은 기록이 있는 곡도 삭제할 수 있고, 관리의 '삭제된 곡'에서 복원할 수 있어요."
            : "참여자가 여럿이거나 샘플·합의·피칭 기록이 있는 곡은 어드민만 삭제할 수 있어요."}
        </p>
        <ActionForm action={deleteSongAction} className="flex flex-col gap-3">
          <input type="hidden" name="song" value={songId} />
          <input
            name="reason"
            maxLength={200}
            placeholder="삭제 이유 (선택)"
            aria-label="삭제 이유"
            className="field px-3 py-2 text-sm"
          />
          <div>
            <button
              type="submit"
              className="rounded-xl border border-control px-3.5 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              이 곡 삭제하기
            </button>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}
