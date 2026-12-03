"use client";

import { useState } from "react";
import { InlineAction } from "@/components/inline-action";
import { changeSongLeadAction } from "@/app/songs/[id]/lead-actions";

export type LeadOption = {
  id: number;
  title: string;
  deadline: string;
  tracks: { no: number; title: string }[];
};

const selectCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

export function LeadChangeForm({
  songId,
  leads,
  currentLeadId,
  currentTrack,
  pitchWarning,
}: {
  songId: string;
  leads: LeadOption[];
  currentLeadId: string;
  currentTrack: string;
  pitchWarning: boolean;
}) {
  const [leadId, setLeadId] = useState(currentLeadId);
  const [trackNo, setTrackNo] = useState(currentTrack);
  const lead = leads.find((l) => String(l.id) === leadId);
  const unchanged = leadId === currentLeadId && trackNo === currentTrack;

  const buttonLabel =
    leadId === ""
      ? "연결 해제"
      : currentLeadId
        ? "리드 변경"
        : "리드 연결";

  return (
    <InlineAction
      action={changeSongLeadAction}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="song" value={songId} />

      <div className="flex flex-wrap items-center gap-2">
        <select
          name="lead_id"
          value={leadId}
          onChange={(e) => {
            setLeadId(e.target.value);
            setTrackNo("");
          }}
          aria-label="리드"
          className={selectCls}
        >
          <option value="">
            {currentLeadId ? "단독 곡으로 전환 (연결 해제)" : "리드 선택"}
          </option>
          {leads.map((l) => (
            <option key={l.id} value={String(l.id)}>
              {l.title} · {l.deadline}
            </option>
          ))}
        </select>

        {lead && lead.tracks.length > 0 && (
          <select
            name="lead_track"
            value={trackNo}
            onChange={(e) => setTrackNo(e.target.value)}
            aria-label="요청 곡"
            className={selectCls}
          >
            <option value="">특정 요청 곡 없이 연결</option>
            {lead.tracks.map((t) => (
              <option key={t.no} value={String(t.no)}>
                요청 곡 #{t.no} · {t.title}
              </option>
            ))}
          </select>
        )}

        <button
          type="submit"
          disabled={unchanged}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          {buttonLabel}
        </button>
      </div>

      {pitchWarning && !unchanged && (
        <p className="rounded-md border border-dashed border-foreground/40 p-3 text-xs text-muted-foreground">
          이 곡에는 이미 피칭 관련 합의가 있습니다. 리드를 바꿔도 기존 합의는
          그대로 남지만, 새 제출처에 맞춰 피칭 합의를 새 버전으로 다시 받는 것을
          권장합니다.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        변경하면 활동 로그에 이전 리드와 새 리드가 남습니다.
      </p>
    </InlineAction>
  );
}
