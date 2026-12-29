"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { CheckGroup } from "@/components/check-group";
import { FieldRow } from "@/components/field-row";
import { Icon, btnPrimary } from "@/components/ui";
import type { SongFormState } from "@/lib/song-form";
import type { LeadFormInitial } from "@/lib/leads";
import { DraftBanner } from "@/components/draft-banner";
import { draftKey, keepLeadDraft } from "@/lib/draft";
import { useDraft } from "@/lib/use-draft";

type Opt = { id: number; label: string };
type Values = Record<string, string[]> | undefined;
type TrackInit = LeadFormInitial["tracks"][number];

const MAX_TRACKS = 10;
const MAX_REFS = 5;
const inputCls =
  "w-full field px-3 py-2 text-sm";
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

function flat(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

// 줄바꿈으로 나뉜 글을 "a, b, c"로 보여 줍니다.
function linesSummary(s: string): string {
  return s
    .split(/\r?\n/)
    .map(flat)
    .filter(Boolean)
    .join(", ");
}

// 요청 곡 제목들을 "2곡 · 곡A, 곡B"로 보여 줍니다. 요청 곡이 없으면 빈 글.
function trackSummary(titles: string[]): string {
  if (titles.length === 0) return "";
  const named = titles.map(flat).filter(Boolean);
  return named.length > 0
    ? `${titles.length}곡 · ${named.join(", ")}`
    : `${titles.length}곡`;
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
  isEdit,
  hasError,
}: {
  genres: Opt[];
  initial: LeadFormInitial;
  v: Values;
  isEdit: boolean;
  hasError: boolean;
}) {
  const [trackCount, setTrackCount] = useState(() =>
    v
      ? Object.keys(v).filter((k) => /^t\d+_title$/.test(k)).length
      : initial.tracks.length
  );

  // ---------- 줄 요약 (처음 값) ----------
  const initProvider = flat(one(v, "provider", initial.provider));
  const initLimitRaw = one(v, "submit_limit", initial.submitLimit).trim();
  const initLimit = initLimitRaw ? `${initLimitRaw}곡` : "";
  const initNote = flat(one(v, "source_note", initial.sourceNote));
  const initCheck = linesSummary(one(v, "checklist", initial.checklist));
  const initTitles = v
    ? Object.keys(v)
        .map((k) => k.match(/^t(\d+)_title$/))
        .filter((m): m is RegExpMatchArray => !!m)
        .sort((a, b) => Number(a[1]) - Number(b[1]))
        .map((m) => v[m[0]]?.[0] ?? "")
    : initial.tracks.map((t) => t.title);
  const initTracks = trackSummary(initTitles);

  // 수정 화면은 전부 펼치고, 저장 오류가 났을 때는 값이 있는 줄만 펼칩니다.
  const openIf = (summary: string) =>
    isEdit || (hasError && summary !== "");

  return (
    <>
      <section className={cardCls}>
        <label className="flex flex-col gap-2">
          <span className="text-lg font-semibold">
            {isEdit ? "리드 제목" : "어떤 리드예요?"}
          </span>
          <input
            name="title"
            required
            maxLength={150}
            placeholder="리드 제목 (알아보기 쉬운 이름이면 돼요)"
            defaultValue={one(v, "title", initial.title)}
            className={inputCls + " py-3 text-base"}
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            받은 내용{" "}
            <span className={hintCls}>
              원문을 통째로 붙여넣으면 돼요. 동의·유의·참고 사항까지 그대로요.
              (최대 20,000자)
            </span>
          </span>
          <textarea
            name="body"
            rows={8}
            maxLength={20000}
            placeholder="받은 메일이나 메시지를 여기에 붙여넣어 주세요"
            defaultValue={one(v, "body", initial.body)}
            className={inputCls}
          />
        </label>

        <label className="flex flex-col gap-2 sm:max-w-xs">
          <span className="text-sm font-medium">
            마감 일시{" "}
            <span className={hintCls}>한국 시간, 선택 · 적으면 D-숫자로 보여요</span>
          </span>
          <input
            type="datetime-local"
            name="deadline_at"
            defaultValue={one(v, "deadline_at", initial.deadline)}
            className={inputCls}
          />
        </label>
      </section>

      <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        리드는 활동 중인 멤버 전체가 볼 수 있고, 열람 기록이 남습니다. 팀 밖으로
        옮기지 마세요. 제공처 내부 관리용 번호나 공개 등급은 적지 않아도
        됩니다.
      </p>

      <section className="surface overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4">
          <h2 className="text-[15px] font-semibold">더 알려주기</h2>
          <p className={hintCls}>
            전부 선택이에요. 적고 싶은 줄만 눌러서 적어요.
          </p>
        </div>

        <FieldRow
          title="제공처"
          hint="회사·아티스트명"
          emptyText="없음"
          initialSummary={initProvider}
          readSummary={(fd) => flat(String(fd.get("provider") ?? ""))}
          defaultOpen={openIf(initProvider)}
        >
          <input
            name="provider"
            aria-label="제공처"
            maxLength={200}
            defaultValue={one(v, "provider", initial.provider)}
            className={inputCls}
          />
        </FieldRow>

        <FieldRow
          title="제출 가능 곡 수"
          emptyText="없음"
          initialSummary={initLimit}
          readSummary={(fd) => {
            const n = String(fd.get("submit_limit") ?? "").trim();
            return n ? `${n}곡` : "";
          }}
          defaultOpen={openIf(initLimit)}
        >
          <input
            type="number"
            name="submit_limit"
            aria-label="제출 가능 곡 수"
            min={1}
            max={99}
            defaultValue={one(v, "submit_limit", initial.submitLimit)}
            className={inputCls + " sm:max-w-[10rem]"}
          />
        </FieldRow>

        <FieldRow
          title="원문 위치 메모"
          hint="예: 메일 제목, 받은 날짜 (파일은 저장하지 않습니다)"
          emptyText="없음"
          initialSummary={initNote}
          readSummary={(fd) => flat(String(fd.get("source_note") ?? ""))}
          defaultOpen={openIf(initNote)}
        >
          <input
            name="source_note"
            aria-label="원문 위치 메모"
            maxLength={500}
            defaultValue={one(v, "source_note", initial.sourceNote)}
            className={inputCls}
          />
        </FieldRow>

        <FieldRow
          title="제출 체크리스트"
          hint={
            '한 줄에 하나씩, 최대 10줄. 예: "최종본 mp3", "가사 문서". 비워 둬도 됩니다.'
          }
          emptyText="없음"
          initialSummary={initCheck}
          readSummary={(fd) => linesSummary(String(fd.get("checklist") ?? ""))}
          defaultOpen={openIf(initCheck)}
        >
          <textarea
            name="checklist"
            aria-label="제출 체크리스트"
            rows={5}
            defaultValue={one(v, "checklist", initial.checklist)}
            className={inputCls}
          />
        </FieldRow>

        <FieldRow
          title="요청 곡 나눠 적기"
          hint="리드가 곡별 요청을 담고 있을 때만 적으세요. 최대 10개. 비워 둔 칸은 저장되지 않아요. 안 적어도 곡을 이 리드에 연결할 수 있어요."
          emptyText="없음"
          initialSummary={initTracks}
          readSummary={(fd) => {
            const titles: string[] = [];
            for (let i = 0; i < MAX_TRACKS; i++) {
              if (!fd.has(`t${i}_title`)) break;
              titles.push(String(fd.get(`t${i}_title`) ?? ""));
            }
            return trackSummary(titles);
          }}
          defaultOpen={openIf(initTracks)}
        >
          <div className="flex flex-col gap-4">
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
                  onClick={() =>
                    setTrackCount((n) => Math.min(MAX_TRACKS, n + 1))
                  }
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
          </div>
        </FieldRow>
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
  draftUserId,
}: {
  action: (prev: SongFormState, formData: FormData) => Promise<SongFormState>;
  genres: Opt[];
  initial: LeadFormInitial;
  submitLabel: string;
  cancelHref: string;
  leadId?: number;
  draftUserId?: string;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    {} as SongFormState
  );

  // ---------- 임시 저장 (제목·마감 일시만, 이 탭 안에만) ----------
  const draft = useDraft(
    draftUserId ? draftKey("lead", draftUserId) : null,
    keepLeadDraft
  );
  const { persist } = draft;
  const [restored, setRestored] = useState<Record<string, string[]>>();
  const [restoreNo, setRestoreNo] = useState(0);

  // 저장하다 오류가 나면 제목·마감만 다시 임시 저장합니다. (원문은 저장하지 않음)
  useEffect(() => {
    if (state.error && state.values) persist(state.values);
  }, [state, persist]);

  function restoreDraft() {
    const saved = draft.restore();
    if (!saved) return;
    setRestored(saved);
    setRestoreNo((n) => n + 1);
  }

  return (
    <form
      key={`${state.nonce ?? 0}-${restoreNo}`}
      action={formAction}
      onChange={draft.onFormChange}
      onSubmit={draft.discard}
      className="flex flex-col gap-5"
    >
      {draft.offer && (
        <DraftBanner
          onRestore={restoreDraft}
          onDiscard={draft.discard}
          note="받은 내용 원문은 저장하지 않아요. 제목·마감만 돌아와요."
        />
      )}

      {leadId !== undefined && (
        <input type="hidden" name="lead_id" value={String(leadId)} />
      )}

      <Fields
        genres={genres}
        initial={initial}
        v={state.values ?? restored}
        isEdit={leadId !== undefined}
        hasError={!!state.error}
      />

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
            onClick={draft.discard}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            취소
          </Link>
        </div>
      </div>
    </form>
  );
}
