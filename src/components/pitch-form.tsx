"use client";

import { useActionState } from "react";
import { recordPitchAction } from "@/app/songs/[id]/pitch-actions";
import { FieldRow } from "@/components/field-row";
import { Icon, btnPrimary } from "@/components/ui";
import type { PitchFormState } from "@/lib/pitches";

type Handler = { id: string; name: string };
type LeadOpt = { id: number; label: string };

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const labelCls = "flex flex-col gap-1.5 text-sm font-medium";
const hintCls = "text-xs font-normal text-muted-foreground";

function flat(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function PitchForm({
  songId,
  handlers,
  leads,
  defaultHandler,
  defaultLead,
  today,
}: {
  songId: string;
  handlers: Handler[];
  leads: LeadOpt[];
  defaultHandler: string;
  defaultLead: string;
  today: string;
}) {
  const [state, formAction, pending] = useActionState(
    recordPitchAction,
    {} as PitchFormState
  );

  // 오류가 났을 때는 방금 입력한 값을, 처음과 성공 뒤에는 기본값을 보여줍니다
  const v = state.values;
  const one = (name: string, fallback: string) =>
    v ? (v[name]?.[0] ?? "") : fallback;

  const hasError = !!state.error;
  const handlerValue = one("handler", defaultHandler);
  const leadValue = one("lead", defaultLead);

  const nameOf = (id: string) => handlers.find((h) => h.id === id)?.name ?? "";
  const leadLabel = (id: string) =>
    leads.find((l) => String(l.id) === id)?.label ?? "";

  const initVersion = flat(one("version_label", ""));
  const initProof = flat(one("proof", ""));
  const initNote = flat(one("note", ""));

  return (
    <form
      key={state.nonce ?? 0}
      action={formAction}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="song" value={songId} />

      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <label className={labelCls}>
          <span className="text-base">
            어디에 보냈어요?{" "}
            <span className={hintCls}>회사나 공모전 이름</span>
          </span>
          <input
            name="target"
            required
            maxLength={200}
            defaultValue={one("target", "")}
            className={inputCls + " py-2.5"}
          />
        </label>
        <label className={labelCls}>
          <span className="text-base">
            제출일 <span className={hintCls}>오늘로 채워져 있어요</span>
          </span>
          <input
            type="date"
            name="submitted_on"
            required
            defaultValue={one("submitted_on", today)}
            className={inputCls + " py-2.5"}
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">
          더 남기기{" "}
          <span className={hintCls}>
            선택 · 진행자는 나로 채워져 있어서 그대로 두면 돼요
          </span>
        </span>
        <div className="overflow-hidden rounded-xl border border-border/70 bg-background">
          <FieldRow
            title="진행자"
            hint="실제로 보낸 사람"
            emptyText="나"
            initialSummary={nameOf(handlerValue)}
            readSummary={(fd) => nameOf(String(fd.get("handler") ?? ""))}
            defaultOpen={hasError && handlerValue !== defaultHandler}
          >
            <select
              name="handler"
              aria-label="진행자"
              defaultValue={handlerValue}
              className={inputCls}
            >
              {handlers.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </FieldRow>

          <FieldRow
            title="제출 버전 이름"
            hint='권장 · 비우면 "미기재"로 남아요'
            emptyText='비우면 "미기재"'
            initialSummary={initVersion}
            readSummary={(fd) => flat(String(fd.get("version_label") ?? ""))}
            defaultOpen={hasError && initVersion !== ""}
          >
            <input
              name="version_label"
              aria-label="제출 버전 이름"
              maxLength={200}
              placeholder="예: 곡명_Full_20261208_v02.mp3"
              defaultValue={one("version_label", "")}
              className={inputCls}
            />
          </FieldRow>

          <FieldRow
            title="리드 연결"
            emptyText="리드 없음 (개인 인맥 등)"
            initialSummary={leadLabel(leadValue)}
            readSummary={(fd) => leadLabel(String(fd.get("lead") ?? ""))}
            defaultOpen={hasError && leadValue !== defaultLead}
          >
            <select
              name="lead"
              aria-label="리드 연결"
              defaultValue={leadValue}
              className={inputCls}
            >
              <option value="">리드 없음 (개인 인맥 등)</option>
              {leads.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.label}
                </option>
              ))}
            </select>
          </FieldRow>

          <FieldRow
            title="근거 자료 위치"
            hint="예: 보낸 메일함, Discord 메시지 링크"
            emptyText="없음"
            initialSummary={initProof}
            readSummary={(fd) => flat(String(fd.get("proof") ?? ""))}
            defaultOpen={hasError && initProof !== ""}
          >
            <input
              name="proof"
              aria-label="근거 자료 위치"
              maxLength={500}
              defaultValue={one("proof", "")}
              className={inputCls}
            />
          </FieldRow>

          <FieldRow
            title="메모"
            emptyText="없음"
            initialSummary={initNote}
            readSummary={(fd) => flat(String(fd.get("note") ?? ""))}
            defaultOpen={hasError && initNote !== ""}
          >
            <textarea
              name="note"
              aria-label="메모"
              rows={3}
              maxLength={1000}
              defaultValue={one("note", "")}
              className={inputCls}
            />
          </FieldRow>
        </div>
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300"
        >
          {state.error}
        </p>
      )}
      {state.done && !state.error && (
        <p className="inline-flex items-center gap-1.5 text-sm font-medium">
          <Icon name="check" size={15} />
          피칭을 기록했습니다.
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className={btnPrimary + " disabled:opacity-50"}
        >
          {pending ? "기록 중..." : "피칭 기록하기"}
        </button>
      </div>
    </form>
  );
}
