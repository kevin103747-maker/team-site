import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { deadlineLabel, leadState } from "@/lib/leads";
import { LeadChangeForm, type LeadOption } from "@/components/lead-change-form";
import { Icon, StatusPill } from "@/components/ui";

type LeadMini = {
  id: number;
  title: string;
  deadline_at: string | null;
  closed_at: string | null;
  tracks: { no: number; title: string }[];
};

const cols = "id, title, deadline_at, closed_at, tracks";
const card = "surface flex flex-col gap-3 p-5";

export async function LeadSection({
  songId,
  canManage,
}: {
  songId: string;
  canManage: boolean;
}) {
  const supabase = await createClient();

  const { data: songRow } = await supabase
    .from("songs")
    .select("lead_id, lead_track_no")
    .eq("id", songId)
    .maybeSingle();
  const link = songRow as {
    lead_id: number | null;
    lead_track_no: number | null;
  } | null;
  const leadId = link?.lead_id ?? null;
  const trackNo = link?.lead_track_no ?? null;

  // 변경 화면에 필요한 자료는 리더·어드민에게만 읽어 옵니다
  const [currentRes, optionsRes, pitchRes] = await Promise.all([
    leadId !== null
      ? supabase.from("leads").select(cols).eq("id", leadId).maybeSingle()
      : Promise.resolve({ data: null }),
    canManage
      ? supabase
          .from("leads")
          .select(cols)
          .is("closed_at", null)
          .order("deadline_at", { ascending: true, nullsFirst: false })
          .limit(100)
      : Promise.resolve({ data: null }),
    canManage
      ? supabase
          .from("song_agreements")
          .select("id", { count: "exact", head: true })
          .eq("song_id", songId)
          .eq("category", "pitch")
      : Promise.resolve({ count: 0 }),
  ]);

  const now = Date.now();
  const current = (currentRes.data ?? null) as LeadMini | null;
  const state = current ? leadState(current, now) : null;

  const pool = ((optionsRes.data ?? []) as LeadMini[]).filter(
    (l) => leadState(l, now) === "open"
  );
  if (current && !pool.some((l) => l.id === current.id)) pool.unshift(current);
  const options: LeadOption[] = pool.map((l) => ({
    id: l.id,
    title: l.title,
    deadline: deadlineLabel(l, now),
    tracks: (l.tracks ?? []).map((t) => ({ no: t.no, title: t.title })),
  }));

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Icon name="file" size={17} className="text-muted-foreground" />
          리드
        </h2>
        {current && (
          <Link
            href={`/leads/${current.id}`}
            className="group inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            리드 보기
            <Icon
              name="arrow"
              size={14}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        )}
      </div>

      {leadId === null ? (
        <p className="text-sm text-muted-foreground">
          리드 없이 진행하는 단독 곡입니다.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusPill>리드 연결됨</StatusPill>
          {current && (
            <StatusPill tone={state === "open" ? "orange" : "gray"}>
              {deadlineLabel(current, now)}
            </StatusPill>
          )}
          {trackNo !== null && (
            <span className="text-xs text-muted-foreground">
              요청 곡 #{trackNo}
            </span>
          )}
        </div>
      )}

      {canManage && leadId !== null && state !== "open" && (
        <p className="text-xs text-muted-foreground">
          이 리드는 마감되었거나 종료되었습니다. 다른 리드로 다시 낼 수
          있습니다.
        </p>
      )}

      {canManage && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            {leadId === null ? "리드에 연결하기" : "리드 변경 / 연결 해제"}
          </summary>
          <div className="mt-3">
            <LeadChangeForm
              key={`${leadId ?? ""}:${trackNo ?? ""}`}
              songId={songId}
              leads={options}
              currentLeadId={leadId === null ? "" : String(leadId)}
              currentTrack={trackNo === null ? "" : String(trackNo)}
              pitchWarning={(pitchRes.count ?? 0) > 0}
            />
          </div>
        </details>
      )}
    </section>
  );
}
