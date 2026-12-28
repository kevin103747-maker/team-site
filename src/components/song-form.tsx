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

  // 오류 후에는 방금 입력한 값을 그대로 보여주고, 처음에는 초기값을 보여줍니다.
  const v = state.values;
  const one = (name: string, fallback: string) =>
    v ? (v[name]?.[0] ?? "") : fallback;
  const many = (name: string, fallback: string[]) =>
    v ? (v[name] ?? []) : fallback;

  return (
    <form
      key={state.nonce ?? 0}
      action={formAction}
      className="flex flex-col gap-5"
    >
      {initial.songId && (
        <input type="hidden" name="song_id" value={initial.songId} />
      )}

      <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        곡 목록과 기본정보는 활동 중인 멤버 전체가 볼 수 있습니다. 리드 제공처의
        아티스트명, 회사명 등 비밀 정보는 이곳에 적지 마세요.
      </p>
      {leads && (
        <LeadPicker
          leads={leads}
          defaultLead={one("lead_id", initialLead ?? "")}
          defaultTrack={one("lead_track", initialTrack ?? "")}
        />
      )}

      <section className={cardCls}>
        <h2 className="text-[15px] font-semibold">기본 정보</h2>

        <label className={labelCls}>
          곡 제목
          <input
            name="title"
            required
            maxLength={100}
            defaultValue={one("title", initial.title)}
            className={inputCls}
          />
        </label>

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
            rows={5}
            maxLength={2000}
            defaultValue={one("description", initial.description)}
            className={inputCls}
          />
        </label>
      </section>

      <section className={cardCls}>
        <h2 className="text-[15px] font-semibold">분류</h2>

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
      </section>

      <section className={cardCls}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold">레퍼런스 곡</h2>
          <p className={hintCls}>최대 5개, 제목만 필수입니다.</p>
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
      </section>

      <section className={cardCls}>
        <h2 className="text-[15px] font-semibold">Discord 스레드</h2>
        <label className={labelCls}>
          <span>
            스레드 링크 <span className={hintCls}>선택</span>
          </span>
          <input
            name="thread_url"
            placeholder="https://discord.com/channels/..."
            defaultValue={one("thread_url", initial.threadUrl)}
            className={inputCls}
          />
        </label>
      </section>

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
