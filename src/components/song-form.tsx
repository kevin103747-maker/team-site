"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckGroup } from "@/components/check-group";
import { LeadPicker, type LeadChoice } from "@/components/lead-picker";
import { Icon, btnPrimary } from "@/components/ui";
import type { SongFormState } from "@/lib/song-form";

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
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const cardCls = "surface flex flex-col gap-5 p-5";
const labelCls = "flex flex-col gap-1.5 text-sm font-medium";
const hintCls = "text-xs font-normal text-muted-foreground";
const MAX_REFS = 5;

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
}) {
  const [state, formAction, pending] = useActionState(
    action,
    {} as SongFormState
  );
  const [refCount, setRefCount] = useState(
    Math.max(1, Math.min(MAX_REFS, initial.references.length))
  );

  // 수정 화면(곡 번호가 있음)은 전부 펼쳐 보여 주고, 새 곡 화면은 접어 둡니다.
  const isEdit = !!initial.songId;

  // 오류 후에는 방금 입력한 값을 그대로 보여주고, 처음에는 초기값을 보여줍니다.
  const v = state.values;
  const one = (name: string, fallback: string) =>
    v ? (v[name]?.[0] ?? "") : fallback;
  const many = (name: string, fallback: string[]) =>
    v ? (v[name] ?? []) : fallback;

  // 접혀 있어도 폼과 함께 전송되는 칸들(상태·설명·장르·역할·레퍼런스·스레드)
  const detailFields = (
    <div className="flex flex-col gap-6">
      <label className={labelCls}>
        상태
        <select
          name="status"
          defaultValue={one("status", initial.statusId)}
          className={inputCls}
        >
          {statuses.map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className={labelCls}>
        <span>
          설명{" "}
          <span className={hintCls}>분위기, 방향, 현재 진행 상황 등</span>
        </span>
        <textarea
          name="description"
          rows={4}
          maxLength={2000}
          defaultValue={one("description", initial.description)}
          className={inputCls}
        />
      </label>

      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">
          장르 <span className={hintCls}>최대 5개</span>
        </span>
        <CheckGroup
          name="genres"
          options={genres}
          checked={many("genres", initial.genreIds)}
        />
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">
          구하는 역할{" "}
          <span className={hintCls}>
            홈과 곡 목록에서 역할이 맞는 멤버에게 먼저 보입니다
          </span>
        </span>
        <CheckGroup
          name="seeking"
          options={seekingRoles}
          checked={many("seeking", initial.seekingIds)}
        />
      </div>

      {myRoles && (
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium">
            내가 맡을 역할 <span className={hintCls}>복수 선택 가능</span>
          </span>
          <CheckGroup
            name="roles"
            options={myRoles}
            checked={many("roles", [])}
          />
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">레퍼런스 곡</span>
          <span className={hintCls}>최대 5개, 제목만 필수입니다.</span>
        </div>

        <div className="flex flex-col gap-3">
          {Array.from({ length: refCount }, (_, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-3">
              <input
                name={`ref_title_${i}`}
                placeholder="제목 - 아티스트"
                defaultValue={one(
                  `ref_title_${i}`,
                  initial.references[i]?.title ?? ""
                )}
                className={inputCls}
              />
              <input
                name={`ref_url_${i}`}
                placeholder="링크 (https://...)"
                defaultValue={one(
                  `ref_url_${i}`,
                  initial.references[i]?.url ?? ""
                )}
                className={inputCls}
              />
              <input
                name={`ref_note_${i}`}
                placeholder="메모 (예: 드럼 느낌)"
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

      <label className={labelCls}>
        <span>
          Discord 스레드 링크 <span className={hintCls}>선택</span>
        </span>
        <input
          name="thread_url"
          placeholder="https://discord.com/channels/..."
          defaultValue={one("thread_url", initial.threadUrl)}
          className={inputCls}
        />
      </label>
    </div>
  );

  return (
    <form
      key={state.nonce ?? 0}
      action={formAction}
      className="flex flex-col gap-5"
    >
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
          {detailFields}
        </section>
      ) : (
        <details open={!!state.error} className="surface group">
          <summary className="flex cursor-pointer list-none items-start gap-3 p-5 [&::-webkit-details-marker]:hidden">
            <Icon
              name="arrow"
              size={16}
              className="mt-0.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
            />
            <span className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold">더 적기</span>
              <span className={hintCls}>
                상태, 설명, 장르, 구하는 역할, 레퍼런스, 스레드 링크. 안 적어도
                곡을 만들 수 있고, 만든 뒤에 곡 화면에서 언제든 채울 수 있어요.
              </span>
            </span>
          </summary>
          <div className="border-t border-border/70 p-5">{detailFields}</div>
        </details>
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
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            취소
          </Link>
        </div>
      </div>
    </form>
  );
}
