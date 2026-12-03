"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckGroup } from "@/components/check-group";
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
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

export function SongForm({
  action,
  statuses,
  genres,
  seekingRoles,
  myRoles,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (prev: SongFormState, formData: FormData) => Promise<SongFormState>;
  statuses: Opt[];
  genres: Opt[];
  seekingRoles: Opt[];
  myRoles?: Opt[];
  initial: SongFormInitial;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    {} as SongFormState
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
      className="flex flex-col gap-6"
    >
      {initial.songId && (
        <input type="hidden" name="song_id" value={initial.songId} />
      )}

      <p className="rounded-md border border-border p-3 text-sm text-muted-foreground">
        곡 목록과 기본정보는 활동 중인 멤버 전체가 볼 수 있습니다. 리드 제공처의
        아티스트명, 회사명 등 비밀 정보는 이곳에 적지 마세요.
      </p>

      <label className="flex flex-col gap-1 text-sm">
        곡 제목
        <input
          name="title"
          required
          maxLength={100}
          defaultValue={one("title", initial.title)}
          className={inputCls}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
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

      <div className="flex flex-col gap-2 text-sm">
        장르 (최대 5개)
        <CheckGroup
          name="genres"
          options={genres}
          checked={many("genres", initial.genreIds)}
        />
      </div>

      <div className="flex flex-col gap-2 text-sm">
        구하는 역할
        <CheckGroup
          name="seeking"
          options={seekingRoles}
          checked={many("seeking", initial.seekingIds)}
        />
      </div>

      {myRoles && (
        <div className="flex flex-col gap-2 text-sm">
          내가 맡을 역할 (복수 선택)
          <CheckGroup
            name="roles"
            options={myRoles}
            checked={many("roles", [])}
          />
        </div>
      )}

      <label className="flex flex-col gap-1 text-sm">
        설명 (분위기, 방향, 현재 진행 상황 등)
        <textarea
          name="description"
          rows={6}
          maxLength={2000}
          defaultValue={one("description", initial.description)}
          className={inputCls}
        />
      </label>

      <div className="flex flex-col gap-2 text-sm">
        레퍼런스 곡 (최대 5개, 제목만 필수)
        {Array.from({ length: 5 }, (_, i) => (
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

      <label className="flex flex-col gap-1 text-sm">
        Discord 스레드 링크 (선택)
        <input
          name="thread_url"
          placeholder="https://discord.com/channels/..."
          defaultValue={one("thread_url", initial.threadUrl)}
          className={inputCls}
        />
      </label>

      {state.error && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground disabled:opacity-50"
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
    </form>
  );
}
