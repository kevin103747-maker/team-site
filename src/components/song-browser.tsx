"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AvatarStack,
  Icon,
  RoleMark,
  StatusPill,
  btnPrimary,
  btnSecondary,
  statusTone,
} from "@/components/ui";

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
        "rounded-full border px-3 py-1 text-sm font-medium " +
        (active
          ? "border-transparent bg-accent text-accent-foreground"
          : "border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground")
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

const pillCls =
  "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium";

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
  // 장르·역할 필터는 평소엔 접어 두고, 조건이 걸려 있으면 처음부터 펼침
  const [showMore, setShowMore] = useState(
    initial.genre > 0 || initial.role > 0
  );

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

  const moreCount = (genre ? 1 : 0) + (role ? 1 : 0);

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
      <div className="surface flex flex-col items-start gap-4 p-6">
        <p className="text-sm text-muted-foreground">
          아직 등록된 곡이 없습니다. 첫 곡을 등록해 보세요.
        </p>
        <Link href="/songs/new" className={btnPrimary}>
          <Icon name="plus" size={15} />새 곡 등록
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="relative">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="제목, 리더, 참여자, 장르, 역할로 검색"
            aria-label="곡 검색"
            className="surface w-full py-2.5 pl-10 pr-4 text-sm placeholder:text-muted-foreground"
          />
        </div>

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

        {(genres.length > 0 || roles.length > 0) && (
          <>
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              aria-expanded={showMore}
              className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <Icon
                name="arrow"
                size={14}
                className={"transition-transform " + (showMore ? "rotate-90" : "")}
              />
              장르·역할로 더 찾기
              {moreCount > 0 && (
                <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-foreground">
                  {moreCount}
                </span>
              )}
            </button>
            {showMore && (
              <div className="flex flex-col gap-3">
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
            )}
          </>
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
            className="rounded-xl border border-border bg-card px-3 py-1.5 text-sm"
          >
            <option value="new">최신순</option>
            <option value="old">오래된순</option>
            <option value="title">제목순</option>
            <option value="deadline">마감 임박순</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface flex flex-col items-start gap-3 p-6">
          <p className="text-sm text-muted-foreground">
            조건에 맞는 곡이 없습니다.
          </p>
          <button type="button" onClick={resetAll} className={btnSecondary}>
            필터 초기화
          </button>
        </div>
      ) : (
        <ul className="flex flex-col">
          {filtered.map((s) => (
            <li
              key={s.id}
              className="border-b border-border/60 last:border-b-0"
            >
              <Link
                href={`/songs/${s.id}`}
                className="group flex items-center gap-5 rounded-2xl px-4 py-5 transition hover:bg-card hover:shadow-sm"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-lg font-semibold leading-snug">
                      {s.title}
                    </span>
                    {s.isNew && (
                      <span
                        className={
                          pillCls + " bg-point font-bold text-point-foreground"
                        }
                      >
                        신규
                      </span>
                    )}
                    {s.mine === "invited" && (
                      <span
                        className={
                          pillCls + " bg-point font-bold text-point-foreground"
                        }
                      >
                        초대받음
                      </span>
                    )}
                    {s.mine === "requested" && (
                      <span
                        className={pillCls + " bg-muted text-muted-foreground"}
                      >
                        요청 중
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                    <StatusPill tone={statusTone(s.statusLabel)}>
                      {s.statusLabel}
                    </StatusPill>
                    <span>
                      {s.vacant ? "리더 공석" : `리더 ${s.leaderName}`}
                    </span>
                    {s.genres.length > 0 && <span>· {s.genres.join(" · ")}</span>}
                  </div>

                  {s.seeking.length > 0 && (
                    <p className="text-sm">
                      <span className="text-muted-foreground">
                        구하는 역할{" "}
                      </span>
                      <span className="font-medium">
                        {s.seeking.join(", ")}
                      </span>
                    </p>
                  )}

                  {s.leadLabel && (
                    <p
                      className={
                        "inline-flex items-center gap-1 text-xs " +
                        (s.leadOpen
                          ? "font-semibold text-point-text"
                          : "text-muted-foreground")
                      }
                    >
                      <Icon name="file" size={12} />
                      리드 · {s.leadLabel}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  {s.mine === "active" &&
                    (s.isLeader ? (
                      <RoleMark>리더</RoleMark>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Icon name="check" size={12} />
                        참여 중
                      </span>
                    ))}
                  <AvatarStack names={s.participants} />
                  <span className="text-xs text-muted-foreground">
                    참여 {s.participants.length}명 · {s.ago} 등록
                  </span>
                </div>

                <Icon
                  name="arrow"
                  size={16}
                  className="shrink-0 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
