import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import {
  buildLabelMap,
  formatDateTime,
  getOptionGroups,
  safeUrl,
} from "@/lib/songs";
import { deadlineLabel, leadState, type LeadRow } from "@/lib/leads";
import { InlineAction } from "@/components/inline-action";
import { DeleteLeadForm } from "@/components/delete-lead-form";
import { LeadViewRecorder } from "@/components/lead-view-recorder";
import { Watermark } from "@/components/watermark";
import {
  Avatar,
  Icon,
  SectionHeading,
  StatusPill,
  btnPrimary,
  btnSecondary,
  statusTone,
} from "@/components/ui";
import { setLeadClosedAction } from "./actions";
import { NextStepNote } from "@/components/next-step-note";

type LinkedSong = {
  id: string;
  title: string;
  status_id: number;
  lead_track_no: number | null;
  created_by_name: string;
};
type ViewRow = {
  user_display_name: string;
  first_viewed_at: string;
  last_viewed_at: string;
};

function SongLine({
  song,
  status,
}: {
  song: LinkedSong;
  status: string | undefined;
}) {
  return (
    <li>
      <Link
        href={`/songs/${song.id}`}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
      >
        <Avatar name={song.created_by_name} size={28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {song.title}
          </span>
          <span className="block text-xs text-muted-foreground">
            {song.created_by_name}
          </span>
        </span>
        {status && <StatusPill tone={statusTone(status)}>{status}</StatusPill>}
      </Link>
    </li>
  );
}

async function LeadContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId < 1) notFound();

  const { userId, profile } = await requireAccess("member");
  const supabase = await createClient();
  const isOwner = profile.role === "owner";

  const [leadRes, songsRes, groups] = await Promise.all([
    supabase.from("leads").select("*").eq("id", leadId).maybeSingle(),
    supabase
      .from("songs")
      .select("id, title, status_id, lead_track_no, created_by_name")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: true }),
    getOptionGroups(),
  ]);

  const lead = leadRes.data as LeadRow | null;
  if (!lead) notFound();
  const songs = (songsRes.data ?? []) as LinkedSong[];
  const labels = buildLabelMap(groups);

  let views: ViewRow[] = [];
  if (isOwner) {
    const { data } = await supabase
      .from("lead_views")
      .select("user_display_name, first_viewed_at, last_viewed_at")
      .eq("lead_id", leadId)
      .order("last_viewed_at", { ascending: false });
    views = (data ?? []) as ViewRow[];
  }

  const now = Date.now();
  const state = leadState(lead, now);
  const canEdit = lead.created_by === userId || isOwner;
  const checklist = lead.checklist ?? [];
  const tracks = lead.tracks ?? [];
  const songsOfTrack = (no: number) =>
    songs.filter((s) => s.lead_track_no === no);
  const wholeLeadSongs = songs.filter((s) => s.lead_track_no === null);
  const sideSongs = tracks.length > 0 ? wholeLeadSongs : songs;

  const meta: { label: string; value: React.ReactNode }[] = [];
  if (lead.provider) meta.push({ label: "제공처", value: lead.provider });
  if (lead.deadline_at)
    meta.push({ label: "마감", value: formatDateTime(lead.deadline_at) });
  meta.push({
    label: "등록",
    value: (
      <span className="inline-flex items-center gap-1.5">
        <Avatar name={lead.created_by_name} size={18} />
        {lead.created_by_name} · {formatDateTime(lead.created_at)}
      </span>
    ),
  });
  if (lead.source_note)
    meta.push({ label: "원문 위치", value: lead.source_note });

  return (
    <>
      <Watermark text={profile.display_name} />
      <LeadViewRecorder leadId={lead.id} />

      {/* ---------- 머리띠 ---------- */}
      <section className="bg-hero">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 pb-7 pt-6">
          <Link
            href="/leads"
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <span aria-hidden>←</span> 리드 목록
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <StatusPill tone={state === "open" ? "orange" : "gray"}>
              {deadlineLabel(lead, now)}
            </StatusPill>
            {lead.submit_limit !== null && (
              <span className="text-xs text-muted-foreground">
                제출 가능 {lead.submit_limit}곡
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
            {lead.title}
          </h1>

          <dl className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
            {meta.map((m) => (
              <div key={m.label} className="flex items-center gap-1.5">
                <dt className="text-muted-foreground">{m.label}</dt>
                <dd className="font-medium">{m.value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            {state === "open" && (
              <Link href={`/songs/new?lead=${lead.id}`} className={btnPrimary}>
                <Icon name="plus" size={15} />
                이 리드로 곡 만들기
              </Link>
            )}
            {canEdit && (
              <Link href={`/leads/${lead.id}/edit`} className={btnSecondary}>
                수정
              </Link>
            )}
            {canEdit && (lead.closed_at || state === "open") && (
              <InlineAction
                action={setLeadClosedAction}
                className="flex flex-wrap items-center gap-2"
              >
                <input type="hidden" name="lead_id" value={String(lead.id)} />
                <input
                  type="hidden"
                  name="closed"
                  value={lead.closed_at ? "0" : "1"}
                />
                <button type="submit" className={btnSecondary}>
                  {lead.closed_at ? "다시 열기" : "종료 처리"}
                </button>
              </InlineAction>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8">
        {sp.welcome === "1" && lead.created_by === userId && (
          <NextStepNote
            title="리드를 등록했어요"
            links={
              state === "open"
                ? [
                    {
                      href: `/songs/new?lead=${lead.id}`,
                      label: "이 리드로 곡 만들기",
                    },
                  ]
                : []
            }
          >
            이제 팀 모두가 볼 수 있어요. 관심 있는 멤버가 [이 리드로 곡 만들기]를
            눌러 곡을 열고, 다른 멤버들이 거기에 붙어요.
          </NextStepNote>
        )}
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          이 화면은 팀 밖으로 옮기지 마세요. 열람 기록이 남고, 화면에는 보는
          사람의 이름이 흐리게 표시됩니다.
        </p>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* ---------- 왼쪽: 본문, 요청 곡 ---------- */}
          <div className="flex min-w-0 flex-col gap-6">
            {lead.body && (
              <section className="surface flex flex-col gap-3 p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Icon
                    name="file"
                    size={17}
                    className="text-muted-foreground"
                  />
                  본문
                </h2>
                <p className="whitespace-pre-wrap break-words text-sm leading-7">
                  {lead.body}
                </p>
              </section>
            )}

            {tracks.length > 0 && (
              <section className="flex flex-col gap-3">
                <SectionHeading
                  icon="note"
                  title="요청 곡"
                  count={tracks.length}
                />
                {tracks.map((t) => {
                  const attached = songsOfTrack(t.no);
                  const genreNames = t.genre_ids
                    .map((g) => labels.get(g))
                    .filter((x): x is string => Boolean(x));
                  return (
                    <div key={t.no} className="surface flex flex-col gap-3 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 font-semibold">
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-foreground/75">
                            #{t.no}
                          </span>
                          {t.title}
                        </h3>
                        {state === "open" && (
                          <Link
                            href={`/songs/new?lead=${lead.id}&track=${t.no}`}
                            className={btnSecondary}
                          >
                            이 요청 곡으로 시작
                          </Link>
                        )}
                      </div>
                      {t.concept && (
                        <p className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 px-4 py-3 text-sm leading-relaxed">
                          {t.concept}
                        </p>
                      )}
                      {genreNames.length > 0 && (
                        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>장르</span>
                          {genreNames.map((g, i) => (
                            <span
                              key={`${g}-${i}`}
                              className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75"
                            >
                              {g}
                            </span>
                          ))}
                        </p>
                      )}
                      {t.refs.length > 0 && (
                        <ul className="flex flex-col gap-1 text-sm">
                          {t.refs.map((r, i) => {
                            const href = safeUrl(r.url);
                            return (
                              <li key={i} className="text-muted-foreground">
                                {href ? (
                                  <a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline decoration-foreground/40 underline-offset-2 hover:decoration-foreground"
                                  >
                                    {r.title}
                                  </a>
                                ) : (
                                  r.title
                                )}
                                {r.note && ` — ${r.note}`}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {attached.length > 0 && (
                        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-muted/40">
                          {attached.map((s) => (
                            <SongLine
                              key={s.id}
                              song={s}
                              status={labels.get(s.status_id)}
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </div>

          {/* ---------- 오른쪽: 붙은 곡, 체크리스트 ---------- */}
          <div className="flex min-w-0 flex-col gap-6">
            <section className="flex flex-col gap-3">
              <SectionHeading
                icon="users"
                title="이 리드에 붙은 곡"
                count={songs.length}
              />
              {songs.length === 0 ? (
                <div className="surface p-5">
                  <p className="text-sm text-muted-foreground">
                    아직 붙은 곡이 없습니다.
                  </p>
                </div>
              ) : sideSongs.length === 0 ? (
                <div className="surface p-5">
                  <p className="text-sm text-muted-foreground">
                    요청 곡에 연결된 곡만 있습니다.
                  </p>
                </div>
              ) : (
                <>
                  {wholeLeadSongs.length > 0 && tracks.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      특정 요청 곡을 정하지 않은 곡
                    </p>
                  )}
                  <ul className="surface divide-y divide-border/70 overflow-hidden">
                    {sideSongs.map((s) => (
                      <SongLine
                        key={s.id}
                        song={s}
                        status={labels.get(s.status_id)}
                      />
                    ))}
                  </ul>
                </>
              )}
            </section>

            {checklist.length > 0 && (
              <section className="surface flex flex-col gap-3 p-5">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Icon
                    name="checkCircle"
                    size={17}
                    className="text-muted-foreground"
                  />
                  제출 체크리스트
                </h2>
                <ul className="flex flex-col gap-2 text-sm">
                  {checklist.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        aria-hidden
                        className="mt-0.5 h-4 w-4 shrink-0 rounded-md border border-foreground/30"
                      />
                      <span className="break-words">{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        {/* ---------- 어드민 전용 ---------- */}
        {isOwner && (
          <section className="surface flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <Icon name="clock" size={17} className="text-muted-foreground" />
              열람 현황 (어드민만 보임)
            </h2>
            {views.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                아직 열람한 사람이 없습니다.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border/70 text-sm">
                {views.map((v, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Avatar name={v.user_display_name} size={22} />
                      {v.user_display_name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      처음 {formatDateTime(v.first_viewed_at)} · 마지막{" "}
                      {formatDateTime(v.last_viewed_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {isOwner && (
          <details className="surface p-5">
            <summary className="cursor-pointer text-sm font-semibold">
              리드 삭제 (어드민)
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              {songs.length > 0 ? (
                <p className="text-sm text-muted-foreground">
                  붙은 곡이 있어 삭제할 수 없습니다. 곡의 리드 연결을 먼저
                  해제해야 합니다.
                </p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    삭제하면 되돌릴 수 없습니다. 삭제 사실은 활동 로그에 남고,
                    열람 기록은 유지됩니다.
                  </p>
                  <DeleteLeadForm id={lead.id} title={lead.title} />
                </>
              )}
            </div>
          </details>
        )}
      </div>
    </>
  );
}

export default function LeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  return (
    <main>
      <Suspense
        fallback={
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-8">
            <div className="h-28 animate-pulse rounded-2xl bg-muted" />
            <div className="h-48 animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <LeadContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
