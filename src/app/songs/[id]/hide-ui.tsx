import { createClient } from "@/lib/supabase/server";
import { InlineAction } from "@/components/inline-action";
import { hideRecordAction, unhideRecordAction } from "./hide-actions";

export type HiddenRec = {
  rec_type: string;
  rec_group: number;
  by_user: string;
  by_name: string;
  at_time: string;
  why: string | null;
};

export async function loadHidden(songId: string): Promise<HiddenRec[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_hidden_records", {
    p_song: songId,
  });
  return (data ?? []) as HiddenRec[];
}

const subtleBtn =
  "inline-flex items-center justify-center rounded-xl border border-foreground/25 px-3.5 py-1.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50";
const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function HideButton({
  type,
  group,
  songId,
}: {
  type: "sample" | "agreement";
  group: number;
  songId: string;
}) {
  return (
    <details>
      <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
        이 기록 숨기기
      </summary>
      <InlineAction
        action={hideRecordAction}
        className="mt-3 flex flex-col gap-2 rounded-xl bg-muted/60 p-4"
      >
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="song" value={songId} />
        <input
          name="reason"
          maxLength={200}
          placeholder="사유 (선택, 참여자 모두에게 보입니다)"
          className={inputCls}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          숨기면 다른 참여자에게는 내용이 보이지 않고, 어드민만 내용을 봅니다.
          해제는 숨긴 본인과 어드민만 할 수 있고, 숨긴 동안에는 새 버전과
          확인을 추가할 수 없습니다. 사유에는 숨긴 내용을 적지 마세요.
        </p>
        <div>
          <button type="submit" className={subtleBtn}>
            숨김 처리
          </button>
        </div>
      </InlineAction>
    </details>
  );
}

export function HiddenNotice({
  rec,
  userId,
  isOwner,
  songId,
  withContent,
}: {
  rec: HiddenRec;
  userId: string;
  isOwner: boolean;
  songId: string;
  withContent: boolean;
}) {
  const canUnhide = isOwner || rec.by_user === userId;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-foreground/25 bg-muted/40 p-4">
      <p className="text-sm">
        <span className="font-medium">{rec.by_name}</span>님이 이 기록을 숨김
        처리했습니다.
        <span className="text-muted-foreground">
          {" "}
          {fmt(rec.at_time)}
        </span>
      </p>
      {rec.why && (
        <p className="whitespace-pre-wrap text-xs text-muted-foreground">
          사유: {rec.why}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {withContent
          ? "어드민이라서 내용이 보입니다. 다른 참여자에게는 보이지 않습니다."
          : "내용은 어드민만 볼 수 있고, 해제는 숨긴 본인과 어드민만 할 수 있습니다."}
      </p>
      {canUnhide && (
        <InlineAction action={unhideRecordAction}>
          <input type="hidden" name="type" value={rec.rec_type} />
          <input type="hidden" name="group" value={rec.rec_group} />
          <input type="hidden" name="song" value={songId} />
          <button type="submit" className={subtleBtn}>
            숨김 해제
          </button>
        </InlineAction>
      )}
    </div>
  );
}
