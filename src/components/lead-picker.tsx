"use client";

import { useState } from "react";

export type LeadChoice = {
  id: number;
  title: string;
  deadline: string;
  tracks: {
    no: number;
    title: string;
    concept: string;
    genres: string[];
    refs: string[];
  }[];
};

const selectCls =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

export function LeadPicker({
  leads,
  defaultLead,
  defaultTrack,
}: {
  leads: LeadChoice[];
  defaultLead: string;
  defaultTrack: string;
}) {
  const [leadId, setLeadId] = useState(defaultLead);
  const [trackNo, setTrackNo] = useState(defaultTrack);
  const lead = leads.find((l) => String(l.id) === leadId);
  const track = lead?.tracks.find((t) => String(t.no) === trackNo);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">어디에 낼 곡인가요?</h2>
        <p className="text-xs text-muted-foreground">
          리드 없이 만드는 단독 곡도 됩니다. 리드는 진행 중인 것만 보이고,
          나중에 곡 화면에서 다른 리드로 바꿀 수 있습니다.
        </p>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        리드
        <select
          name="lead_id"
          value={leadId}
          onChange={(e) => {
            setLeadId(e.target.value);
            setTrackNo("");
          }}
          className={selectCls}
        >
          <option value="">단독 곡 (리드 없음)</option>
          {leads.map((l) => (
            <option key={l.id} value={String(l.id)}>
              {l.title} · {l.deadline}
            </option>
          ))}
        </select>
      </label>

      {lead && lead.tracks.length > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          요청 곡
          <select
            name="lead_track"
            value={trackNo}
            onChange={(e) => setTrackNo(e.target.value)}
            className={selectCls}
          >
            <option value="">특정 요청 곡 없이 연결</option>
            {lead.tracks.map((t) => (
              <option key={t.no} value={String(t.no)}>
                요청 곡 #{t.no} · {t.title}
              </option>
            ))}
          </select>
        </label>
      )}

      {track && (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border p-3 text-sm">
          <p className="font-medium">
            요청 곡 #{track.no} · {track.title}
          </p>
          {track.concept && (
            <p className="whitespace-pre-wrap break-words text-muted-foreground">
              {track.concept}
            </p>
          )}
          {track.genres.length > 0 && (
            <p className="text-xs text-muted-foreground">
              장르: {track.genres.join(", ")}
            </p>
          )}
          {track.refs.length > 0 && (
            <p className="text-xs text-muted-foreground">
              레퍼런스: {track.refs.join(" / ")}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            아래 곡 정보는 직접 채워 주세요. 곡 정보는 모든 멤버에게 보이므로
            제공처 이름은 적지 마세요.
          </p>
        </div>
      )}
    </section>
  );
}
