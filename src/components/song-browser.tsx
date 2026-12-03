"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type FilterOption = { id: number; label: string };

export type SongCard = {
  id: string;
  title: string;
  statusId: number;
  statusLabel: string;
  vacant: boolean;
  leaderName: string | null;
  participants: string[];
  genreIds: number[];
  genres: string[];
  seekingIds: number[];
  seeking: string[];
  createdMs: number;
  ago: string;
  isNew: boolean;
  mine: "active" | "invited" | "requested" | null;
  isLeader: boolean;
  leadLabel: string | null;
  leadOpen: boolean;
  leadDeadlineMs: number | null;
};

export type SortKey = "new" | "old" | "title" | "deadline";

export type InitialFilters = {
  q: string;
  status: number;
  genre: number;
  role: number;
  mine: boolean;
  seeking: boolean;
  vacant: boolean;
  lead: boolean;
  sort: SortKey;
};

const boxCls = "rounded-xl border border-border bg-card";
const smallChip =
  "rounded border border-border px-2 py-0.5 text-xs text-muted-foreground";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "rounded-full border px-3 py-1 text-sm transition-colors " +
        (active
          ? "border-accent bg-accent text-accent-foreground"
          : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground")
      }
    >
      {children}
    </button>
  );
}

function ChipRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

export function SongBrowser({
  songs,
  statuses,
  genres,
  roles,
  initial,
}: {
  songs: SongCard[];
  statuses: FilterOption[];
  genres: FilterOption[];
  roles: FilterOption[];
  initial: InitialFilters;
}) {
  const [q, setQ] = useState(initial.q);
  const [status, setStatus] = useState(initial.status);
  const [genre, setGenre] = useState(initial.genre);
  const [role, setRole] = useState(initial.role);
  const [mine, setMine] = useState(initial.mine);
  const [seeking, setSeeking] = useState(initial.seeking);
  const [vacant, setVacant] = useState(initial.vacant);
  const [lead, setLead] = useState(initial.lead);
  const [sort, setSort] = useState<SortKey>(initial.sort);

  // 필터 상태를 주소창에 반영 (새로고침·링크 공유용). 서버를 다시 부르지는 않습니다.
  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", String(status));
    if (genre) params.set("genre", String(genre));
    if (role) params.set("role", String(role));
    if (mine) params.set("mine", "1");
    if (seeking) params.set("seeking", "1");
    if (vacant) params.set("vacant", "1");
    if (lead) params.set("lead", "1");
    if (sort !== "new") params.set("sort", sort);
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      qs ? `?${qs}` : window.location.pathname
    );
  }, [q, status, genre, role, mine, seeking, vacant, lead, sort]);

  const keyword = q.trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = songs.filter((s) => {
      if (status && s.statusId !== status) return false;
      if (genre && !s.genreIds.includes(genre)) return false;
      if (role && !s.seekingIds.includes(role)) return false;
      if (mine && s.mine !== "active") return false;
      if (seeking && s.seekingIds.length === 0) return false;
      if (vacant && !s.vacant) return false;
      if (lead && !s.leadOpen) return false;
      if (keyword) {
        const hay = [
          s.title,
          s.leaderName ?? "",
          ...s.participants,
          ...s.genres,
          ...s.seeking,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "old") return a.createdMs - b.createdMs;
      if (sort === "title") return a.title.localeCompare(b.title, "ko");
      if (sort === "deadline") {
        // 진행 중인 리드의 마감이 가까운 곡이 먼저, 나머지는 최신순
        const da = a.leadDeadlineMs ?? Infinity;
        const db = b.leadDeadlineMs ?? Infinity;
        if (da !== db) return da - db;
        return b.createdMs - a.createdMs;
      }
      return b.createdMs - a.createdMs;
    });
  }, [songs, status, genre, role, mine, seeking, vacant, lead, keyword, sort]);

  const hasFilter =
    !!keyword ||
    !!status ||
    !!genre ||
    !!role ||
    mine ||
    seeking ||
    vacant ||
    lead;

  function resetAll() {
    setQ("");
    setStatus(0);
    setGenre(0);
    setRole(0);
    setMine(false);
    setSeeking(false);
    setVacant(false);
    setLead(false);
  }

  if (songs.length === 0) {
    return (
      <div className={boxCls + " flex flex-col items-start gap-3 p-6"}>
        <p className="text-sm text-muted-foreground">
          아직 등록된 곡이 없습니다. 첫 곡을 등록해 보세요.
        </p>
        <Link
          href="/songs/new"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          새 곡 만들기
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className={boxCls + " flex flex-col gap-4 p-4"}>
        <input
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="제목, 리더, 참여자, 장르, 역할로 검색"
          aria-label="곡 검색"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />

        <div className="flex flex-wrap gap-2">
          <Chip active={mine} onClick={() => setMine((v) => !v)}>
            내 곡만
          </Chip>
          <Chip active={seeking} onClick={() => setSeeking((v) => !v)}>
            구하는 역할 있음
          </Chip>
          <Chip active={vacant} onClick={() => setVacant((v) => !v)}>
            리더 공석
          </Chip>
          <Chip active={lead} onClick={() => setLead((v) => !v)}>
            리드 진행 중
          </Chip>
        </div>

        {statuses.length > 0 && (
          <ChipRow label="상태">
            {statuses.map((o) => (
              <Chip
                key={o.id}
                active={status === o.id}
                onClick={() => setStatus(status === o.id ? 0 : o.id)}
              >
                {o.label}
              </Chip>
            ))}
          </ChipRow>
        )}
        {genres.length > 0 && (
          <ChipRow label="장르">
            {genres.map((o) => (
              <Chip
                key={o.id}
                active={genre === o.id}
                onClick={() => setGenre(genre === o.id ? 0 : o.id)}
              >
                {o.label}
              </Chip>
            ))}
          </ChipRow>
        )}
        {roles.length > 0 && (
          <ChipRow label="구하는 역할">
            {roles.map((o) => (
              <Chip
                key={o.id}
                active={role === o.id}
                onClick={() => setRole(role === o.id ? 0 : o.id)}
              >
                {o.label}
              </Chip>
            ))}
          </ChipRow>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          곡 {filtered.length}개
          {hasFilter && ` (전체 ${songs.length}개 중)`}
        </p>
        <div className="flex items-center gap-3">
          {hasFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              필터 초기화
            </button>
          )}
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            aria-label="정렬"
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="new">최신순</option>
            <option value="old">오래된순</option>
            <option value="title">제목순</option>
            <option value="deadline">마감 임박순</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={boxCls + " flex flex-col items-start gap-3 p-6"}>
          <p className="text-sm text-muted-foreground">
            조건에 맞는 곡이 없습니다.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((s) => (
            <li key={s.id}>
              <Link
                href={`/songs/${s.id}`}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:border-foreground/40"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{s.title}</span>
                  <span className={smallChip}>{s.statusLabel}</span>
                  {s.leadLabel && (
                    <span
                      className={
                        s.leadOpen
                          ? "rounded border border-foreground/50 px-2 py-0.5 text-xs font-medium"
                          : smallChip
                      }
                    >
                      리드 · {s.leadLabel}
                    </span>
                  )}
                  {s.isNew && (
                    <span className="rounded border border-border px-2 py-0.5 text-xs">
                      신규
                    </span>
                  )}
                  {s.mine === "active" && (
                    <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                      {s.isLeader ? "내 곡 · 리더" : "참여 중"}
                    </span>
                  )}
                  {s.mine === "invited" && (
                    <span className="rounded border border-dashed border-foreground/60 px-2 py-0.5 text-xs">
                      초대받음
                    </span>
                  )}
                  {s.mine === "requested" && (
                    <span className="rounded border border-dashed border-foreground/60 px-2 py-0.5 text-xs">
                      요청 중
                    </span>
                  )}
                  {s.vacant && (
                    <span className="rounded border border-border px-2 py-0.5 text-xs">
                      리더 공석
                    </span>
                  )}
                </div>

                <p className="text-sm text-muted-foreground">
                  리더 {s.vacant ? "공석" : s.leaderName} · 참여자{" "}
                  {s.participants.length}명
                  {s.participants.length > 0 &&
                    ` (${s.participants.join(", ")})`}
                </p>

                {s.genres.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {s.genres.map((g) => (
                      <span key={g} className={smallChip}>
                        {g}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {s.seeking.length > 0 ? (
                    <p className="text-sm">
                      <span className="text-muted-foreground">구하는 역할 </span>
                      <span className="font-medium">
                        {s.seeking.join(", ")}
                      </span>
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="text-xs text-muted-foreground">
                    {s.ago} 등록
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
