import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { InlineAction } from "@/components/inline-action";
import { CopyButton } from "@/components/copy-button";
import { PitchForm } from "@/components/pitch-form";
import { Avatar, Icon, StatusPill, btnSecondary, type Tone } from "@/components/ui";
import { getInactiveIds } from "@/lib/inactive";
import { deadlineLabel } from "@/lib/leads";
import { formatDateTime } from "@/lib/songs";
import {
  agreementSummary,
  buildCopyText,
  currentStatus,
  eventChoices,
  eventLabel,
  rolesText,
  snapParticipants,
  snapSamples,
  type Pitch,
  type PitchEvent,
  type PitchEventType,
} from "@/lib/pitches";
import { loadHidden } from "./hide-ui";
import { addPitchEventAction } from "./pitch-actions";

type SongMini = { title: string; leader_id: string; lead_id: number | null };
type MemberMini = { user_id: string; user_display_name: string };
type OwnerMini = { id: string; display_name: string };
type LeadMini = {
  id: number;
  title: string;
  deadline_at: string | null;
  closed_at: string | null;
};
type AgreeMini = {
  id: number;
  group_id: number;
  version_no: number;
  title: string;
};

const inputCls =
  "rounded-xl border border-border bg-background px-3 py-1.5 text-sm";

function todayKst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(
    new Date()
  );
}

function statusTone(status: PitchEventType): Tone {
  return status === "accepted" ? "green" : "gray";
}

export async function PitchSection({
  songId,
  userId,
}: {
  songId: string;
  userId: string;
}) {
  const supabase = await createClient();

  const [partRes, ownerRes] = await Promise.all([
    supabase.rpc("is_song_participant", { p_song: songId }),
    supabase.rpc("is_owner"),
  ]);
  const isParticipant = partRes.data === true;
  const isOwner = ownerRes.data === true;

  if (!isParticipant && !isOwner) {
    return (
      <section className="surface flex flex-col gap-2 p-5">
        <h2 className="text-[15px] font-semibold">피칭 기록</h2>
        <p className="text-sm text-muted-foreground">
          피칭 기록은 이 곡의 참여자만 볼 수 있습니다.
        </p>
      </section>
    );
  }

  const [songRes, pitchRes, memberRes, ownersRes, leadsRes, agreeRes] =
    await Promise.all([
      supabase
        .from("songs")
        .select("title, leader_id, lead_id")
        .eq("id", songId)
        .maybeSingle(),
      supabase
        .from("song_pitches")
        .select("*")
        .eq("song_id", songId)
        .order("id", { ascending: false })
        .limit(100),
      supabase
        .from("song_members")
        .select("user_id, user_display_name")
        .eq("song_id", songId)
        .eq("status", "active"),
      supabase.rpc("member_directory").eq("role", "owner"),
      supabase
        .from("leads")
        .select("id, title, deadline_at, closed_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("song_agreements")
        .select("id, group_id, version_no, title")
        .eq("song_id", songId)
        .eq("category", "pitch"),
    ]);

  const song = songRes.data as SongMini | null;
  if (!song) return null;

  const pitches = (pitchRes.data ?? []) as Pitch[];
  const members = (memberRes.data ?? []) as MemberMini[];
  const owners = (ownersRes.data ?? []) as OwnerMini[];
  const leads = (leadsRes.data ?? []) as LeadMini[];
  const agreements = (agreeRes.data ?? []) as AgreeMini[];
  const now = Date.now();

  // 진행 기록(이벤트)
  const eventsByPitch = new Map<number, PitchEvent[]>();
  if (pitches.length > 0) {
    const { data } = await supabase
      .from("song_pitch_events")
      .select("id, pitch_id, event_type, note, actor_name, created_at")
      .in(
        "pitch_id",
        pitches.map((p) => p.id)
      )
      .order("id", { ascending: true });
    for (const e of (data ?? []) as PitchEvent[]) {
      const list = eventsByPitch.get(e.pitch_id) ?? [];
      list.push(e);
      eventsByPitch.set(e.pitch_id, list);
    }
  }

  // 진행자 선택지: 활동 중인 참여자 + 어드민
  const inactiveIds = await getInactiveIds();
  const activeMembers = members.filter((m) => !inactiveIds.has(m.user_id));
  const handlerMap = new Map<string, string>();
  for (const m of activeMembers) handlerMap.set(m.user_id, m.user_display_name);
  for (const o of owners) handlerMap.set(o.id, o.display_name);
  const handlers = [...handlerMap].map(([id, name]) => ({ id, name }));
  const defaultHandler = handlerMap.has(userId) ? userId : "";

  // 지금 기준 피칭 동의 합의 현황 (숨김 처리된 합의는 제외)
  const hidden = await loadHidden(songId);
  const hiddenGroups = new Set(
    hidden.filter((h) => h.rec_type === "agreement").map((h) => h.rec_group)
  );
  const latestByGroup = new Map<number, AgreeMini>();
  for (const a of agreements) {
    if (hiddenGroups.has(a.group_id)) continue;
    const cur = latestByGroup.get(a.group_id);
    if (!cur || a.version_no > cur.version_no) latestByGroup.set(a.group_id, a);
  }
  const latestAgreements = [...latestByGroup.values()];

  let confirms: { agreement_id: number; user_id: string }[] = [];
  if (latestAgreements.length > 0) {
    const { data } = await supabase
      .from("song_agreement_confirms")
      .select("agreement_id, user_id")
      .in(
        "agreement_id",
        latestAgreements.map((a) => a.id)
      );
    confirms = (data ?? []) as { agreement_id: number; user_id: string }[];
  }
  const nowStatus = latestAgreements.map((a) => {
    const done = new Set(
      confirms.filter((c) => c.agreement_id === a.id).map((c) => c.user_id)
    );
    const waiting = activeMembers
      .filter((m) => !done.has(m.user_id))
      .map((m) => m.user_display_name);
    return {
      key: a.id,
      title: a.title,
      version: a.version_no,
      done: activeMembers.length - waiting.length,
      total: activeMembers.length,
      waiting,
    };
  });

  const leadMap = new Map(leads.map((l) => [l.id, l]));
  const leadOptions = leads.map((l) => ({
    id: l.id,
    label: `${l.title} · ${deadlineLabel(l, now)}`,
  }));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          피칭 기록
          {pitches.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {pitches.length}
            </span>
          )}
        </h2>
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          외부로 곡을 보낸 사실을 남깁니다. 기록은 수정하거나 지울 수 없고,
          진행 상태는 줄을 추가하는 방식으로 쌓입니다. 잘못 적었다면 메모로
          정정을 남기세요. 이 내역은 곡 참여자와 어드민만 볼 수 있습니다.
        </p>
      </div>

      {/* ---------- 지금 기준 합의 현황 ---------- */}
      <div className="surface flex flex-col gap-3 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Icon
            name="checkCircle"
            size={16}
            className="text-muted-foreground"
          />
          제출 전 확인: 피칭 동의 합의
        </p>
        {nowStatus.length === 0 ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            이 곡에는 &quot;피칭 동의&quot; 분류의 합의가 없습니다. 기록은 할 수
            있지만, 외부 제출 전에 합의 탭에서 참여자 전원의 확인을 받아 두는
            것을 권장합니다.
          </p>
        ) : (
          nowStatus.map((s) => {
            const all = s.total > 0 && s.waiting.length === 0;
            const pct =
              s.total > 0
                ? Math.min(100, Math.round((s.done / s.total) * 100))
                : 0;
            return (
              <div key={s.key} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    &quot;{s.title}&quot;
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">
                    v{s.version}
                  </span>
                  {s.total > 0 && (
                    <StatusPill tone={all ? "green" : "orange"}>
                      {all ? "전원 확인" : "확인 대기"}
                    </StatusPill>
                  )}
                </div>
                {s.total > 0 && (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`활동 중 참여자 ${s.total}명 중 ${s.done}명 확인`}
                  >
                    <div
                      className={
                        "h-full rounded-full " +
                        (all ? "bg-emerald-500" : "bg-point")
                      }
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  확인 {s.done}/{s.total}명
                  {s.waiting.length > 0 && ` · 미확인: ${s.waiting.join(", ")}`}
                  {all && " · 전원 확인"}
                </p>
              </div>
            );
          })
        )}
        <p className="text-xs text-muted-foreground">
          확인이 덜 되어도 기록은 막지 않습니다. 현황은 안내용입니다.
        </p>
      </div>

      {/* ---------- 기록 폼 ---------- */}
      <details className="surface p-5" open={pitches.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <Icon name="plus" size={16} />
          새 피칭 기록하기
        </summary>
        <div className="mt-4">
          <PitchForm
            songId={songId}
            handlers={handlers}
            leads={leadOptions}
            defaultHandler={defaultHandler}
            defaultLead={song.lead_id === null ? "" : String(song.lead_id)}
            today={todayKst()}
          />
        </div>
      </details>

      {/* ---------- 기록 목록 ---------- */}
      {pitches.length === 0 ? (
        <div className="surface flex items-center gap-4 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <Icon name="inbox" size={20} />
          </span>
          <div>
            <p className="text-sm font-semibold">
              아직 기록된 피칭이 없습니다.
            </p>
            <p className="text-xs text-muted-foreground">
              곡을 외부로 보냈다면 위의 &quot;새 피칭 기록하기&quot;로 남겨
              주세요.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {pitches.map((p) => {
            const events = eventsByPitch.get(p.id) ?? [];
            const status = currentStatus(events);
            const parts = snapParticipants(p);
            const samples = snapSamples(p);
            const summary = agreementSummary(p);
            const lead = p.lead_id === null ? null : leadMap.get(p.lead_id);
            const canAct =
              isOwner || p.handler_id === userId || song.leader_id === userId;

            const rows: [string, string | null][] = [
              ["진행자", p.handler_name],
              ["제출 버전", p.version_label ?? "미기재"],
              [
                "리드",
                p.lead_id === null
                  ? null
                  : lead
                    ? `${lead.title} · ${deadlineLabel(lead, now)}`
                    : "리드 연결됨",
              ],
              ["근거 자료 위치", p.proof_location],
              ["메모", p.note],
            ];

            return (
              <li key={p.id} className="surface flex flex-col gap-4 p-5">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    <span className="text-base font-semibold">
                      {p.target_name}
                    </span>
                    <StatusPill tone={statusTone(status)}>
                      {eventLabel[status]}
                    </StatusPill>
                    <span className="text-xs text-muted-foreground">
                      제출일 {p.submitted_on}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {p.created_by_name} · {formatDateTime(p.created_at)} 기록
                  </span>
                </div>

                <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[7rem_1fr]">
                  {rows
                    .filter(([, v]) => v !== null && v !== "")
                    .map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="whitespace-pre-wrap break-words">{v}</dd>
                      </div>
                    ))}
                </dl>

                {/* 제출 당시 정보 */}
                <details className="text-sm">
                  <summary className="cursor-pointer text-sm font-medium text-foreground/80 hover:text-foreground">
                    제출 당시 정보 (참여자 {parts.length}명 · 샘플{" "}
                    {samples.length}개)
                  </summary>
                  <div className="mt-3 flex flex-col gap-4 rounded-xl bg-muted/60 p-4">
                    <div className="flex flex-col gap-1.5">
                      <p className="font-medium">참여자와 역할</p>
                      {parts.length === 0 ? (
                        <p className="text-xs text-muted-foreground">없음</p>
                      ) : (
                        <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                          {parts.map((x) => (
                            <li
                              key={x.user_id}
                              className="flex items-center gap-2"
                            >
                              <Avatar name={x.name} size={18} />
                              <span>
                                {x.name}
                                {rolesText(x.roles)
                                  ? ` · ${rolesText(x.roles)}`
                                  : " · 역할 미정"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <p className="font-medium">사용 샘플</p>
                      {samples.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          샘플 없음
                        </p>
                      ) : (
                        <ul className="text-xs text-muted-foreground">
                          {samples.map((s, i) => (
                            <li key={i}>{s.source_name}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <p className="font-medium">피칭 동의 확인 (제출 당시)</p>
                      {summary.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          피칭 동의 합의 없음
                        </p>
                      ) : (
                        summary.map((s, i) => (
                          <p
                            key={i}
                            className="text-xs text-muted-foreground"
                          >
                            &quot;{s.title}&quot; v{s.version} · 확인 {s.done}/
                            {s.total}명
                            {s.waiting.length > 0 &&
                              ` · 미확인: ${s.waiting.join(", ")}`}
                          </p>
                        ))
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      숨김 처리된 샘플·합의는 이 목록에 넣지 않았습니다.
                    </p>
                  </div>
                </details>

                <div className="flex flex-wrap items-center gap-2">
                  <CopyButton text={buildCopyText(song.title, p)} />
                  <span className="text-xs text-muted-foreground">
                    메모·근거 자료 위치·합의 현황은 복사되지 않습니다.
                  </span>
                </div>

                {/* 진행 기록 */}
                <details className="text-sm" open={events.length > 2}>
                  <summary className="cursor-pointer text-sm font-medium text-foreground/80 hover:text-foreground">
                    진행 기록 ({events.length})
                  </summary>
                  <ul className="mt-3 flex flex-col gap-3">
                    {events.map((e, i) => (
                      <li key={e.id} className="flex items-start gap-3">
                        <span
                          className={
                            "mt-1.5 h-2 w-2 shrink-0 rounded-full " +
                            (i === events.length - 1
                              ? "bg-point"
                              : "bg-foreground/30")
                          }
                        />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">
                              {eventLabel[e.event_type]}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {e.actor_name} · {formatDateTime(e.created_at)}
                            </span>
                          </span>
                          {e.note && (
                            <span className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                              {e.note}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>

                {canAct && (
                  <InlineAction
                    action={addPitchEventAction}
                    className="flex flex-col gap-2 border-t border-border/70 pt-3"
                  >
                    <input type="hidden" name="song" value={songId} />
                    <input type="hidden" name="pitch" value={String(p.id)} />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        name="type"
                        defaultValue="accepted"
                        aria-label="기록할 상태"
                        className={inputCls}
                      >
                        {eventChoices.map((t) => (
                          <option key={t} value={t}>
                            {eventLabel[t]}
                          </option>
                        ))}
                      </select>
                      <input
                        name="note"
                        maxLength={500}
                        placeholder="메모 (메모 추가·제출됨으로 되돌릴 때는 필수)"
                        aria-label="메모"
                        className={inputCls + " min-w-0 flex-1"}
                      />
                      <button type="submit" className={btnSecondary}>
                        기록
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      진행자, 곡 리더, 어드민만 기록할 수 있습니다. 한 번 남긴
                      기록은 지울 수 없습니다.
                    </p>
                  </InlineAction>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
