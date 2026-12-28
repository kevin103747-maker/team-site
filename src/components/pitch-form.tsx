"use client";

import { useActionState } from "react";
import { recordPitchAction } from "@/app/songs/[id]/pitch-actions";
import { Icon, btnPrimary } from "@/components/ui";
import type { PitchFormState } from "@/lib/pitches";

type Handler = { id: string; name: string };
type LeadOpt = { id: number; label: string };

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const labelCls = "flex flex-col gap-1.5 text-sm font-medium";
const hintCls = "text-xs font-normal text-muted-foreground";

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

  return (
    <form
      key={state.nonce ?? 0}
      action={formAction}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="song" value={songId} />

      <label className={labelCls}>
        <span>
          제출처 <span className={hintCls}>필수 · 회사나 공모전 이름</span>
        </span>
        <input
          name="target"
          required
          maxLength={200}
          defaultValue={one("target", "")}
          className={inputCls}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          <span>
            제출일 <span className={hintCls}>필수</span>
          </span>
          <input
            type="date"
            name="submitted_on"
            required
            defaultValue={one("submitted_on", today)}
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          <span>
            진행자 <span className={hintCls}>필수 · 실제로 보낸 사람</span>
          </span>
          <select
            name="handler"
            defaultValue={one("handler", defaultHandler)}
            className={inputCls}
          >
            {handlers.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={labelCls}>
        <span>
          제출 버전 이름{" "}
          <span className={hintCls}>권장 · 비우면 &quot;미기재&quot;</span>
        </span>
        <input
          name="version_label"
          maxLength={200}
          placeholder="예: 곡명_Full_20261208_v02.mp3"
          defaultValue={one("version_label", "")}
          className={inputCls}
        />
      </label>

      <details className="rounded-xl bg-muted/60 p-4">
        <summary className="cursor-pointer text-sm font-medium text-foreground/80 hover:text-foreground">
          선택 입력 (쓰지 않아도 됩니다)
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          <label className={labelCls}>
            리드
            <select
              name="lead"
              defaultValue={one("lead", defaultLead)}
              className={inputCls}
            >
              <option value="">리드 없음 (개인 인맥 등)</option>
              {leads.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            <span>
              증빙 위치{" "}
              <span className={hintCls}>
                예: 보낸 메일함, Discord 메시지 링크
              </span>
            </span>
            <input
              name="proof"
              maxLength={500}
              defaultValue={one("proof", "")}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            메모
            <textarea
              name="note"
              rows={3}
              maxLength={1000}
              defaultValue={one("note", "")}
              className={inputCls}
            />
          </label>
        </div>
      </details>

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
