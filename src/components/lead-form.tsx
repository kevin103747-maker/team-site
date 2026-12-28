"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckGroup } from "@/components/check-group";
import { Icon, btnPrimary } from "@/components/ui";
import type { SongFormState } from "@/lib/song-form";
import type { LeadFormInitial } from "@/lib/leads";

type Opt = { id: number; label: string };
type Values = Record<string, string[]> | undefined;
type TrackInit = LeadFormInitial["tracks"][number];

const MAX_TRACKS = 10;
const MAX_REFS = 5;
const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const cardCls = "surface flex flex-col gap-5 p-5";
const labelCls = "flex flex-col gap-1.5 text-sm font-medium";
const hintCls = "text-xs font-normal text-muted-foreground";
const smallBtn =
  "inline-flex items-center gap-1.5 rounded-xl border border-foreground/25 px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted";

function one(v: Values, name: string, fallback: string): string {
  return v ? (v[name]?.[0] ?? "") : fallback;
}
function many(v: Values, name: string, fallback: string[]): string[] {
  return v ? (v[name] ?? []) : fallback;
}

function startRefCount(v: Values, p: string, init?: TrackInit): number {
  if (v) {
    let n = 1;
    for (let j = 0; j < MAX_REFS; j++) {
      const filled = ["ref_title_", "ref_url_", "ref_note_"].some(
        (k) => (v[`${p}${k}${j}`]?.[0] ?? "") !== ""
      );
      if (filled) n = j + 1;
    }
    return n;
  }
  return Math.max(1, Math.min(MAX_REFS, init?.refs.length ?? 0));
}

function TrackEditor({
  index,
  genres,
  v,
  init,
}: {
  index: number;
  genres: Opt[];
  v: Values;
  init?: TrackInit;
}) {
  const p = `t${index}_`;
  const [refCount, setRefCount] = useState(() => startRefCount(v, p, init));

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-muted/50 p-4">
      <h3 className="text-sm font-semibold">요청 곡 #{index + 1}</h3>

      <label className={labelCls}>
        제목
        <input
          name={`${p}title`}
          maxLength={100}
          defaultValue={one(v, `${p}title`, init?.title ?? "")}
          className={inputCls}
        />
      </label>

      <label className={labelCls}>
        <span>
          컨셉 / 요청 내용{" "}
          <span className={hintCls}>원문 그대로 붙여넣어도 됩니다</span>
        </span>
        <textarea
          name={`${p}concept`}
          rows={4}
          maxLength={2000}
          defaultValue={one(v, `${p}concept`, init?.concept ?? "")}
          className={inputCls}
        />
      </label>

      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">
          장르 <span className={hintCls}>최대 5개</span>
        </span>
        <CheckGroup
          name={`${p}genres`}
          options={genres}
          checked={many(v, `${p}genres`, init?.genreIds ?? [])}
        />
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">
          레퍼런스 <span className={hintCls}>최대 5개, 제목만 필수</span>
        </span>
        {Array.from({ length: refCount }, (_, j) => (
          <div key={j} className="grid gap-2 sm:grid-cols-3">
            <input
              name={`${p}ref_title_${j}`}
              placeholder="제목 - 아티스트"
              defaultValue={one(
                v,
                `${p}ref_title_${j}`,
                init?.refs[j]?.title ?? ""
              )}
              className={inputCls}
            />
            <input
              name={`${p}ref_url_${j}`}
              placeholder="링크 (https://...)"
              defaultValue={one(
                v,
                `${p}ref_url_${j}`,
                init?.refs[j]?.url ?? ""
              )}
              className={inputCls}
            />
            <input
              name={`${p}ref_note_${j}`}
              placeholder="메모"
              defaultValue={one(
                v,
                `${p}ref_note_${j}`,
                init?.refs[j]?.note ?? ""
              )}
              className={inputCls}
            />
          </div>
        ))}
        {refCount < MAX_REFS && (
          <div>
            <button
              type="button"
              onClick={() => setRefCount((n) => Math.min(MAX_REFS, n + 1))}
              className={smallBtn}
            >
              <Icon name="plus" size={14} />
              레퍼런스 추가
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Fields({
  genres,
  initial,
  v,
}: {
  genres: Opt[];
  initial: LeadFormInitial;
  v: Values;
}) {
  const [trackCount, setTrackCount] = useState(() =>
    v
      ? Object.keys(v).filter((k) => /^t\d+_title$/.test(k)).length
      : initial.tracks.length
  );

  return (
    <>
      <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        리드는 활동 중인 멤버 전체가 볼 수 있고, 열람 기록이 남습니다. 팀 밖으로
        옮기지 마세요. 제공처 내부 관리용 번호나 공개 등급은 적지 않아도
        됩니다.
      </p>

      <section className={cardCls}>
        <h2 className="text-[15px] font-semibold">기본 정보</h2>

        <label className={labelCls}>
          제목
          <input
            name="title"
            required
            maxLength={150}
            defaultValue={one(v, "title", initial.title)}
            className={inputCls}
          />
        </label>

        <label className={labelCls}>
          <span>
            제공처 <span className={hintCls}>회사·아티스트명, 선택</span>
          </span>
          <input
            name="provider"
            maxLength={200}
            defaultValue={one(v, "provider", initial.provider)}
            className={inputCls}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            <span>
              마감 일시 <span className={hintCls}>한국 시간, 선택</span>
            </span>
            <input
              type="datetime-local"
              name="deadline_at"
              defaultValue={one(v, "deadline_at", initial.deadline)}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            <span>
              제출 가능 곡 수 <span className={hintCls}>선택</span>
            </span>
            <input
              type="number"
              name="submit_limit"
              min={1}
              max={99}
              defaultValue={one(v, "submit_limit", initial.submitLimit)}
              className={inputCls}
            />
          </label>
        </div>

        <label className={labelCls}>
          <span>
            원문 위치 메모{" "}
            <span className={hintCls}>
              예: 메일 제목, 받은 날짜 (파일은 저장하지 않습니다)
            </span>
          </span>
          <input
            name="source_note"
            maxLength={500}
            defaultValue={one(v, "source_note", initial.sourceNote)}
            className={inputCls}
          />
        </label>
      </section>

      <section className={cardCls}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold">본문</h2>
          <p className={hintCls}>
            원문의 동의·유의·참고 사항을 그대로 붙여넣으세요. 최대 20,000자.
          </p>
        </div>
        <textarea
          name="body"
          rows={12}
          maxLength={20000}
          defaultValue={one(v, "body", initial.body)}
          className={inputCls}
          aria-label="본문"
        />
      </section>

      <section className={cardCls}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold">제출 체크리스트</h2>
          <p className={hintCls}>
            한 줄에 하나씩, 최대 10줄. 예: &quot;최종본 mp3&quot;, &quot;가사
            문서&quot;. 비워 둬도 됩니다.
          </p>
        </div>
        <textarea
          name="checklist"
          rows={5}
          defaultValue={one(v, "checklist", initial.checklist)}
          className={inputCls}
          aria-label="제출 체크리스트"
        />
      </section>

      <section className={cardCls}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold">요청 곡</h2>
          <p className={hintCls}>
            리드가 곡별 요청을 담고 있을 때만 적으세요. 최대 10개. 비워 둔 칸은
            저장되지 않습니다.
          </p>
        </div>

        {Array.from({ length: trackCount }, (_, i) => (
          <TrackEditor
            key={i}
            index={i}
            genres={genres}
            v={v}
            init={initial.tracks[i]}
          />
        ))}

        <div className="flex flex-wrap gap-2">
          {trackCount < MAX_TRACKS && (
            <button
              type="button"
              onClick={() => setTrackCount((n) => Math.min(MAX_TRACKS, n + 1))}
              className={smallBtn}
            >
              <Icon name="plus" size={14} />
              요청 곡 추가
            </button>
          )}
          {trackCount > 0 && (
            <button
              type="button"
              onClick={() => setTrackCount((n) => Math.max(0, n - 1))}
              className={smallBtn}
            >
              마지막 요청 곡 지우기
            </button>
          )}
        </div>
      </section>
    </>
  );
}

export function LeadForm({
  action,
  genres,
  initial,
  submitLabel,
  cancelHref,
  leadId,
}: {
  action: (prev: SongFormState, formData: FormData) => Promise<SongFormState>;
  genres: Opt[];
  initial: LeadFormInitial;
  submitLabel: string;
  cancelHref: string;
  leadId?: number;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    {} as SongFormState
  );

  return (
    <form
      key={state.nonce ?? 0}
      action={formAction}
      className="flex flex-col gap-5"
    >
      {leadId !== undefined && (
        <input type="hidden" name="lead_id" value={String(leadId)} />
      )}

      <Fields genres={genres} initial={initial} v={state.values} />

      <div className="sticky bottom-4 z-10 flex flex-col gap-2 rounded-2xl bg-card px-5 py-3 shadow-lg ring-1 ring-border">
        {state.error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300"
          >
            {state.error}
          </p>
        )}
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className={btnPrimary + " disabled:opacity-50"}
          >
            {pending ? "저장 중..." : submitLabel}
          </button>
          <Link
            href={cancelHref}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            취소
          </Link>
        </div>
      </div>
    </form>
  );
}
