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
import { setLeadClosedAction } from "./actions";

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

const card = "flex flex-col gap-3 rounded-xl border border-border bg-card p-5";
const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground";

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
        className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:border-foreground/40"
      >
        <span className="font-medium">{song.title}</span>
        {status && (
          <span className="text-xs text-muted-foreground">{status}</span>
        )}
        <span className="text-xs text-muted-foreground">
          · {song.created_by_name}
        </span>
      </Link>
    </li>
  );
}

async function LeadContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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

  return (
    <>
      <Watermark text={profile.display_name} />
      <LeadViewRecorder leadId={lead.id} />

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={
              "rounded-full px-2 py-0.5 " +
              (state === "open"
                ? "bg-accent font-medium text-accent-foreground"
                : "border border-border text-muted-foreground")
            }
          >
            {deadlineLabel(lead, now)}
          </span>
          {lead.submit_limit !== null && (
            <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
              제출 가능 {lead.submit_limit}곡
            </span>
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{lead.title}</h1>
        <dl className="flex flex-col gap-1 text-sm text-muted-foreground">
          {lead.provider && (
            <div>
              <dt className="inline font-medium text-foreground">제공처 </dt>
              <dd className="inline">{lead.provider}</dd>
            </div>
          )}
          {lead.deadline_at && (
            <div>
              <dt className="inline font-medium text-foreground">마감 </dt>
              <dd className="inline">{formatDateTime(lead.deadline_at)}</dd>
            </div>
          )}
          <div>
            <dt className="inline font-medium text-foreground">등록 </dt>
            <dd className="inline">
              {lead.created_by_name} · {formatDateTime(lead.created_at)}
            </dd>
          </div>
          {lead.source_note && (
            <div>
              <dt className="inline font-medium text-foreground">원문 위치 </dt>
              <dd className="inline">{lead.source_note}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          {state === "open" && (
            <Link
              href={`/songs/new?lead=${lead.id}`}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
            >
              이 리드로 곡 만들기
            </Link>
          )}
          {canEdit && (
            <Link href={`/leads/${lead.id}/edit`} className={subtleBtn}>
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
              <button type="submit" className={subtleBtn}>
                {lead.closed_at ? "다시 열기" : "종료 처리"}
              </button>
            </InlineAction>
          )}
        </div>
      </header>

      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        이 화면은 팀 밖으로 옮기지 마세요. 열람 기록이 남고, 화면에는 보는 사람의
        이름이 흐리게 표시됩니다.
      </p>

      {checklist.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">제출 체크리스트</h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {checklist.map((item, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden>☐</span>
                <span className="break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lead.body && (
        <section className={card}>
          <h2 className="font-semibold">본문</h2>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            {lead.body}
          </p>
        </section>
      )}

      {tracks.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">요청 곡 ({tracks.length})</h2>
          {tracks.map((t) => {
            const attached = songsOfTrack(t.no);
            return (
              <div key={t.no} className={card}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    #{t.no} · {t.title}
                  </h3>
                  {state === "open" && (
                    <Link
                      href={`/songs/new?lead=${lead.id}&track=${t.no}`}
                      className={subtleBtn}
                    >
                      이 요청 곡으로 시작
                    </Link>
                  )}
                </div>
                {t.concept && (
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {t.concept}
                  </p>
                )}
                {t.genre_ids.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    장르:{" "}
                    {t.genre_ids
                      .map((g) => labels.get(g))
                      .filter(Boolean)
                      .join(", ")}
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
                              className="underline underline-offset-2"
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
                  <ul className="flex flex-col gap-2">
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

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          이 리드에 붙은 곡 ({songs.length})
        </h2>
        {songs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            아직 붙은 곡이 없습니다.
          </p>
        ) : (
          <>
            {wholeLeadSongs.length > 0 && tracks.length > 0 && (
              <p className="text-xs text-muted-foreground">
                특정 요청 곡을 정하지 않은 곡
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {(tracks.length > 0 ? wholeLeadSongs : songs).map((s) => (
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

      {isOwner && (
        <section className={card}>
          <h2 className="font-semibold">열람 현황 (어드민만 보임)</h2>
          {views.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              아직 열람한 사람이 없습니다.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border text-sm">
              {views.map((v, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <span className="font-medium">{v.user_display_name}</span>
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
        <section className={card}>
          <h2 className="font-semibold">리드 삭제 (어드민)</h2>
          {songs.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              붙은 곡이 있어 삭제할 수 없습니다. 곡의 리드 연결을 먼저
              해제해야 합니다.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                삭제하면 되돌릴 수 없습니다. 삭제 사실은 활동 로그에 남고, 열람
                기록은 유지됩니다.
              </p>
              <DeleteLeadForm id={lead.id} title={lead.title} />
            </>
          )}
        </section>
      )}
    </>
  );
}

export default function LeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <Link
        href="/leads"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← 리드 목록
      </Link>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
            <div className="h-48 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <LeadContent params={params} />
      </Suspense>
    </main>
  );
}
