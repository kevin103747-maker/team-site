"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckGroup } from "@/components/check-group";
import { FieldRow } from "@/components/field-row";
import { LeadPicker, type LeadChoice } from "@/components/lead-picker";
import { Icon, btnPrimary } from "@/components/ui";
import type { SongFormState } from "@/lib/song-form";
import { DraftBanner } from "@/components/draft-banner";
import { draftKey, keepSongDraft, refRowsNeeded } from "@/lib/draft";
import { useDraft } from "@/lib/use-draft";

type Opt = { id: number; label: string };

export type SongFormInitial = {
  songId?: string;
  title: string;
  statusId: string;
  description: string;
  threadUrl: string;
  genreIds: string[];
  seekingIds: string[];
  references: { title: string; url: string; note: string }[];
};

const inputCls =
  "w-full field px-3 py-2 text-sm";
const cardCls = "surface flex flex-col gap-5 p-5";
const labelCls = "flex flex-col gap-1.5 text-sm font-medium";
const hintCls = "text-xs font-normal text-muted-foreground";
const MAX_REFS = 5;

// 선택한 번호들을 이름으로 바꿔 "발라드, R&B"처럼 보여 줍니다.
function labelsOf(opts: Opt[], ids: string[]): string {
  return ids
    .map((id) => opts.find((o) => String(o.id) === id)?.label)
    .filter((x): x is string => !!x)
    .join(", ");
}

function flat(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function SongForm({
  action,
  statuses,
  genres,
  seekingRoles,
  myRoles,
  initial,
  submitLabel,
  cancelHref,
  leads,
  initialLead,
  initialTrack,
  draftUserId,
}: {
  action: (prev: SongFormState, formData: FormData) => Promise<SongFormState>;
  statuses: Opt[];
  genres: Opt[];
  seekingRoles: Opt[];
  myRoles?: Opt[];
  initial: SongFormInitial;
  submitLabel: string;
  cancelHref: string;
  leads?: LeadChoice[];
  initialLead?: string;
  initialTrack?: string;
  draftUserId?: string;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    {} as SongFormState
  );
  const [refCount, setRefCount] = useState(
    Math.max(1, Math.min(MAX_REFS, initial.references.length))
  );

  // ---------- 임시 저장 (이 탭 안에만, 서버로 보내지 않음) ----------
  const draft = useDraft(
    draftUserId ? draftKey("song", draftUserId) : null,
    keepSongDraft
  );
  const { persist } = draft;
  const [restored, setRestored] = useState<Record<string, string[]>>();
  const [restoreNo, setRestoreNo] = useState(0);

  // 저장하다 오류가 나면 화면에 남은 입력값을 다시 임시 저장합니다.
  useEffect(() => {
    if (state.error && state.values) persist(state.values);
  }, [state, persist]);

  function restoreDraft() {
    const saved = draft.restore();
    if (!saved) return;
    // 저장하지 않는 칸(상태, 리드 선택)은 지금 화면의 값으로 채웁니다.
    setRestored({
      status: [initial.statusId],
      lead_id: [initialLead ?? ""],
      lead_track: [initialTrack ?? ""],
      ...saved,
    });
    setRefCount(refRowsNeeded(saved, MAX_REFS));
    setRestoreNo((n) => n + 1);
  }

  // 수정 화면(곡 번호가 있음)은 전부 펼쳐 보여 주고, 새 곡 화면은 줄로 접어 둡니다.
  const isEdit = !!initial.songId;

  // 오류 후에는 방금 입력한 값을 그대로 보여주고, 처음에는 초기값을 보여줍니다.
  const v = state.values ?? restored;
  const one = (name: string, fallback: string) =>
    v ? (v[name]?.[0] ?? "") : fallback;
  const many = (name: string, fallback: string[]) =>
    v ? (v[name] ?? []) : fallback;

  // ---------- 입력칸 (새 곡·수정 화면 공통) ----------
  const statusSelect = (
    <select
      name="status"
      aria-label="상태"
      defaultValue={one("status", initial.statusId)}
      className={inputCls}
    >
      {statuses.map((o) => (
        <option key={o.id} value={String(o.id)}>
          {o.label}
        </option>
      ))}
    </select>
  );

  const descInput = (
    <textarea
      name="description"
      rows={4}
      maxLength={2000}
      aria-label="설명"
      placeholder="분위기, 방향, 현재 진행 상황 등"
      defaultValue={one("description", initial.description)}
      className={inputCls}
    />
  );

  const genresInput = (
    <CheckGroup
      name="genres"
      options={genres}
      checked={many("genres", initial.genreIds)}
    />
  );

  const seekingInput = (
    <CheckGroup
      name="seeking"
      options={seekingRoles}
      checked={many("seeking", initial.seekingIds)}
    />
  );

  const rolesInput = myRoles ? (
    <CheckGroup name="roles" options={myRoles} checked={many("roles", [])} />
  ) : null;

  const refsInput = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {Array.from({ length: refCount }, (_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-3">
            <input
              name={`ref_title_${i}`}
              placeholder="제목 - 아티스트"
              aria-label={`레퍼런스 ${i + 1} 제목`}
              defaultValue={one(
                `ref_title_${i}`,
                initial.references[i]?.title ?? ""
              )}
              className={inputCls}
            />
            <input
              name={`ref_url_${i}`}
              placeholder="링크 (https://...)"
              aria-label={`레퍼런스 ${i + 1} 링크`}
              defaultValue={one(
                `ref_url_${i}`,
                initial.references[i]?.url ?? ""
              )}
              className={inputCls}
            />
            <input
              name={`ref_note_${i}`}
              placeholder="메모 (예: 드럼 느낌)"
              aria-label={`레퍼런스 ${i + 1} 메모`}
              defaultValue={one(
                `ref_note_${i}`,
                initial.references[i]?.note ?? ""
              )}
              className={inputCls}
            />
          </div>
        ))}
      </div>
      {refCount < MAX_REFS && (
        <div>
          <button
            type="button"
            onClick={() => setRefCount((n) => Math.min(MAX_REFS, n + 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/25 px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Icon name="plus" size={14} />
            레퍼런스 추가
          </button>
        </div>
      )}
    </div>
  );

  const threadInput = (
    <input
      name="thread_url"
      aria-label="Discord 스레드 링크"
      placeholder="https://discord.com/channels/..."
      defaultValue={one("thread_url", initial.threadUrl)}
      className={inputCls}
    />
  );

  // ---------- 줄 요약 (처음 값) ----------
  const initGenres = labelsOf(genres, many("genres", initial.genreIds));
  const initSeeking = labelsOf(
    seekingRoles,
    many("seeking", initial.seekingIds)
  );
  const initRoles = myRoles ? labelsOf(myRoles, many("roles", [])) : "";
  const initDesc = flat(one("description", initial.description));
  const initRefs = Array.from({ length: MAX_REFS }, (_, i) =>
    flat(one(`ref_title_${i}`, initial.references[i]?.title ?? ""))
  )
    .filter(Boolean)
    .join(", ");
  const initThread = one("thread_url", initial.threadUrl).trim();

  // 오류가 났을 때, 값이 들어 있는 줄은 펼쳐서 원인을 볼 수 있게 합니다.
  const openIf = (summary: string) =>
    (!!state.error || !!restored) && summary !== "";

  // ---------- 수정 화면용: 제목이 붙은 블록 ----------
  const block = (title: string, hint: string | undefined, body: ReactNode) => (
    <div className="flex flex-col gap-2 text-sm">
      <span className="font-medium">
        {title}
        {hint && <span className={hintCls}> {hint}</span>}
      </span>
      {body}
    </div>
  );

  return (
    <form
      key={`${state.nonce ?? 0}-${restoreNo}`}
      action={formAction}
      onChange={draft.onFormChange}
      onSubmit={draft.discard}
      className="flex flex-col gap-5"
    >
      {draft.offer && (
        <DraftBanner onRestore={restoreDraft} onDiscard={draft.discard} />
      )}

      {initial.songId && (
        <input type="hidden" name="song_id" value={initial.songId} />
      )}

      <section className={cardCls}>
        <label className="flex flex-col gap-2">
          <span className="text-lg font-semibold">
            {isEdit ? "곡 제목" : "어떤 곡이에요?"}
          </span>
          <input
            name="title"
            required
            maxLength={100}
            placeholder="곡 제목 (가제도 괜찮아요)"
            defaultValue={one("title", initial.title)}
            className={inputCls + " py-3 text-base"}
          />
          <span className={hintCls}>
            곡 정보는 활동 중인 모든 멤버에게 보여요. 리드 제공처나 아티스트
            이름 같은 비밀 정보는 적지 말아 주세요.
          </span>
        </label>
      </section>

      {leads && (
        <LeadPicker
          leads={leads}
          defaultLead={one("lead_id", initialLead ?? "")}
          defaultTrack={one("lead_track", initialTrack ?? "")}
        />
      )}

      {isEdit ? (
        <section className={cardCls}>
          <h2 className="text-[15px] font-semibold">곡 정보</h2>
          {block("상태", undefined, statusSelect)}
          {block("설명", undefined, descInput)}
          {block("장르", "최대 5개", genresInput)}
          {block(
            "구하는 역할",
            "홈과 곡 목록에서 역할이 맞는 멤버에게 먼저 보입니다",
            seekingInput
          )}
          {rolesInput && block("내가 맡을 역할", "복수 선택 가능", rolesInput)}
          {block("레퍼런스 곡", "최대 5개, 제목만 필수입니다.", refsInput)}
          {block("Discord 스레드 링크", "선택", threadInput)}
        </section>
      ) : (
        <section className="surface overflow-hidden">
          <div className="flex flex-col gap-1 border-b border-border/70 px-5 py-4">
            <h2 className="text-[15px] font-semibold">더 알려주기</h2>
            <p className={hintCls}>
              전부 선택이에요. 적고 싶은 줄만 눌러서 적어요. 안 적어도 곡을 만들
              수 있고, 만든 뒤에 곡 화면에서 채워도 돼요.
            </p>
          </div>

          {/* 상태는 기본값으로 함께 전송됩니다. 만든 뒤 수정 화면에서 바꿀 수 있어요 */}
          <input
            type="hidden"
            name="status"
            value={one("status", initial.statusId)}
          />

          <FieldRow
            title="장르"
            hint="최대 5개"
            emptyText="선택 안 함"
            initialSummary={initGenres}
            readSummary={(fd) => labelsOf(genres, fd.getAll("genres").map(String))}
            defaultOpen={openIf(initGenres)}
          >
            {genresInput}
          </FieldRow>

          <FieldRow
            title="구하는 역할"
            hint="홈과 곡 목록에서 역할이 맞는 멤버에게 먼저 보입니다"
            emptyText="선택 안 함"
            initialSummary={initSeeking}
            readSummary={(fd) =>
              labelsOf(seekingRoles, fd.getAll("seeking").map(String))
            }
            defaultOpen={openIf(initSeeking)}
          >
            {seekingInput}
          </FieldRow>

          {rolesInput && myRoles && (
            <FieldRow
              title="내가 맡을 역할"
              hint="복수 선택 가능"
              emptyText="선택 안 함"
              initialSummary={initRoles}
              readSummary={(fd) =>
                labelsOf(myRoles, fd.getAll("roles").map(String))
              }
              defaultOpen={openIf(initRoles)}
            >
              {rolesInput}
            </FieldRow>
          )}

          <FieldRow
            title="설명"
            emptyText="없음"
            initialSummary={initDesc}
            readSummary={(fd) => flat(String(fd.get("description") ?? ""))}
            defaultOpen={openIf(initDesc)}
          >
            {descInput}
          </FieldRow>

          <FieldRow
            title="레퍼런스 곡"
            hint="최대 5개, 제목만 필수입니다."
            emptyText="없음"
            initialSummary={initRefs}
            readSummary={(fd) =>
              Array.from({ length: MAX_REFS }, (_, i) =>
                flat(String(fd.get(`ref_title_${i}`) ?? ""))
              )
                .filter(Boolean)
                .join(", ")
            }
            defaultOpen={openIf(initRefs)}
          >
            {refsInput}
          </FieldRow>

          <FieldRow
            title="Discord 링크"
            emptyText="없음"
            initialSummary={initThread}
            readSummary={(fd) => String(fd.get("thread_url") ?? "").trim()}
            defaultOpen={openIf(initThread)}
          >
            {threadInput}
          </FieldRow>
        </section>
      )}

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
