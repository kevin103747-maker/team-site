import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import {
  activeOrKept,
  buildLabelMap,
  formatDateTime,
  getOptionGroups,
  memberStatusLabel,
  safeUrl,
} from "@/lib/songs";
import { CheckGroup } from "@/components/check-group";
import { getInactiveIds } from "@/lib/inactive";
import { InlineAction } from "@/components/inline-action";
import {
  cancelInviteAction,
  inviteAction,
  leaveSongAction,
  removeParticipantAction,
  requestJoinAction,
  respondInviteAction,
  respondRequestAction,
  setMyRolesAction,
  transferLeaderAction,
  withdrawRequestAction,
} from "./actions";
import { SampleSection } from "./sample-section";
import { AgreementSection } from "./agreement-section";
import { LeadSection } from "./lead-section";
import { PitchSection } from "./pitch-section";

type Song = {
  id: string;
  title: string;
  status_id: number;
  description: string;
  thread_url: string | null;
  leader_id: string;
  created_at: string;
  created_by_name: string;
};
type Member = {
  id: number;
  user_id: string;
  status: string;
  request_message: string;
  user_display_name: string;
  created_at: string;
  joined_at: string | null;
  ended_at: string | null;
};
type Prof = { id: string; display_name: string; role: string; status: string };
type Ref = { id: number; title: string; url: string | null; note: string };

const tabs = [
  { key: "overview", label: "개요" },
  { key: "members", label: "참여" },
  { key: "samples", label: "샘플" },
  { key: "agreements", label: "합의" },
  { key: "pitches", label: "피칭" },
] as const;
type TabKey = (typeof tabs)[number]["key"];

const card = "flex flex-col gap-4 rounded-xl border border-border bg-card p-5";
const chip =
  "rounded border border-border px-2 py-0.5 text-xs text-muted-foreground";
const primaryBtn =
  "rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground disabled:opacity-50";
const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50";
const selectCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

async function SongContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab: TabKey = tabs.some((t) => t.key === sp.tab)
    ? (sp.tab as TabKey)
    : "overview";

  const { userId, profile } = await requireAccess("member");
  const supabase = await createClient();

  const { data: songRow } = await supabase
    .from("songs")
    .select(
      "id, title, status_id, description, thread_url, leader_id, created_at, created_by_name"
    )
    .eq("id", id)
    .maybeSingle();
  if (!songRow) notFound();
  const song = songRow as Song;

  const [groups, genresRes, seekingRes, refsRes, membersRes, profilesRes] =
    await Promise.all([
      getOptionGroups(),
      supabase.from("song_genres").select("option_id").eq("song_id", id),
      supabase.from("song_seeking_roles").select("option_id").eq("song_id", id),
      supabase
        .from("song_references")
        .select("id, title, url, note")
        .eq("song_id", id)
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true }),
      supabase
        .from("song_members")
        .select(
          "id, user_id, status, request_message, user_display_name, created_at, joined_at, ended_at"
        )
        .eq("song_id", id)
        .order("id", { ascending: true }),
      supabase.from("profiles").select("id, display_name, role, status"),
    ]);

  const labelOf = buildLabelMap(groups);
  const inactiveIds = await getInactiveIds();
  const members = (membersRes.data ?? []) as Member[];
  const profiles = (profilesRes.data ?? []) as Prof[];
  const refs = (refsRes.data ?? []) as Ref[];
  const genreIds = ((genresRes.data ?? []) as { option_id: number }[]).map(
    (r) => r.option_id
  );
  const seekingIds = ((seekingRes.data ?? []) as { option_id: number }[]).map(
    (r) => r.option_id
  );

  // 참여자별 역할
  const rolesByMember = new Map<number, number[]>();
  if (members.length > 0) {
    const { data: roleRows } = await supabase
      .from("song_member_roles")
      .select("member_id, option_id")
      .in(
        "member_id",
        members.map((m) => m.id)
      );
    for (const r of (roleRows ?? []) as {
      member_id: number;
      option_id: number;
    }[]) {
      const list = rolesByMember.get(r.member_id) ?? [];
      list.push(r.option_id);
      rolesByMember.set(r.member_id, list);
    }
  }
  const roleIdsOf = (memberId: number) => rolesByMember.get(memberId) ?? [];
  const roleText = (memberId: number) =>
    roleIdsOf(memberId)
      .map((oid) => labelOf.get(oid) ?? "?")
      .join(", ") || "역할 미정";

  const isOwner = profile.role === "owner";
  const isLeader = song.leader_id === userId;
  const canManage = isOwner || isLeader;

  const activeAll = members.filter((m) => m.status === "active");
  const active = activeAll.filter((m) => !inactiveIds.has(m.user_id));
  const inactiveParticipants = activeAll.filter((m) =>
    inactiveIds.has(m.user_id)
  );
  const openStatuses = ["invited", "requested", "active"];
  const myRow = members.find(
    (m) => m.user_id === userId && openStatuses.includes(m.status)
  );
  const requests = members.filter((m) => m.status === "requested");
  const invites = members.filter((m) => m.status === "invited");
  const past = members.filter((m) =>
    ["declined", "withdrawn", "left", "removed"].includes(m.status)
  );

  const leaderProfile = profiles.find((p) => p.id === song.leader_id);
  const vacant =
    leaderProfile?.status !== "active" ||
    !active.some((m) => m.user_id === song.leader_id);
  const leaderName =
    active.find((m) => m.user_id === song.leader_id)?.user_display_name ??
    leaderProfile?.display_name ??
    "알 수 없음";

  const openUserIds = new Set(
    members.filter((m) => openStatuses.includes(m.status)).map((m) => m.user_id)
  );
  const inviteCandidates = profiles.filter(
    (p) => p.status === "active" && p.role !== "pending" && !openUserIds.has(p.id)
  );
  const transferCandidates = active.filter(
    (m) =>
      m.user_id !== song.leader_id &&
      profiles.some((p) => p.id === m.user_id && p.status === "active")
  );

  const allRoleOptions = activeOrKept(groups.song_role);
  const threadLink = safeUrl(song.thread_url);

  // 참여 탭에 표시할 "내가 처리할 것" 개수
  const attention =
    (myRow?.status === "invited" ? 1 : 0) + (canManage ? requests.length : 0);

  const tabHref = (key: TabKey) =>
    key === "overview" ? `/songs/${song.id}` : `/songs/${song.id}?tab=${key}`;

  // ---------- 내 참여 (참여 탭) ----------
  const myParticipation = (
    <section className={card}>
      <h2 className="font-semibold">내 참여</h2>

      {!myRow && (
        <InlineAction
          action={requestJoinAction}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="song" value={song.id} />
          <p className="text-sm">
            이 곡에 참여하고 싶다면 요청을 보내세요. 리더가 승인하면 확정됩니다.
          </p>
          <CheckGroup name="roles" options={allRoleOptions} />
          <textarea
            name="message"
            rows={2}
            maxLength={300}
            placeholder="리더에게 남길 말 (선택)"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
          <div>
            <button type="submit" className={primaryBtn}>
              참여 요청 보내기
            </button>
          </div>
        </InlineAction>
      )}

      {myRow?.status === "invited" && (
        <InlineAction
          action={respondInviteAction}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="member" value={myRow.id} />
          <p className="text-sm">
            이 곡에 초대받았습니다. 수락하면 참여가 확정되고 참여 기록이
            남습니다. 맡을 역할을 골라 주세요.
          </p>
          <CheckGroup name="roles" options={allRoleOptions} />
          <div className="flex gap-2">
            <button type="submit" name="accept" value="1" className={primaryBtn}>
              참여 수락
            </button>
            <button type="submit" name="accept" value="0" className={subtleBtn}>
              거절
            </button>
          </div>
        </InlineAction>
      )}

      {myRow?.status === "requested" && (
        <InlineAction
          action={withdrawRequestAction}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="member" value={myRow.id} />
          <p className="text-sm">
            참여 요청을 보냈습니다. 리더의 승인을 기다리는 중입니다.
          </p>
          <button type="submit" className={subtleBtn}>
            요청 철회
          </button>
        </InlineAction>
      )}

      {myRow?.status === "active" && (
        <InlineAction
          action={leaveSongAction}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="song" value={song.id} />
          <p className="text-sm text-muted-foreground">
            나가도 지금까지의 참여 기록은 지워지지 않고 &quot;나감&quot;으로
            남습니다.
          </p>
          <button type="submit" className={subtleBtn}>
            이 곡에서 나가기
          </button>
        </InlineAction>
      )}
    </section>
  );

  return (
    <>
      {/* ---------- 헤더 ---------- */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{song.title}</h1>
          <span className={chip}>{labelOf.get(song.status_id) ?? "-"}</span>
          {vacant && (
            <span className="rounded border border-border px-2 py-0.5 text-xs">
              리더 공석
            </span>
          )}
          {myRow?.status === "active" && (
            <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
              {isLeader ? "내 곡 · 리더" : "참여 중"}
            </span>
          )}
          {myRow?.status === "invited" && (
            <span className="rounded border border-dashed border-foreground/60 px-2 py-0.5 text-xs">
              초대받음
            </span>
          )}
          {myRow?.status === "requested" && (
            <span className="rounded border border-dashed border-foreground/60 px-2 py-0.5 text-xs">
              요청 중
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          리더 {vacant ? "공석" : leaderName} · 만든 사람 {song.created_by_name}{" "}
          · {formatDateTime(song.created_at)}
        </p>
        {(canManage || threadLink) && (
          <div className="flex flex-wrap gap-2">
            {threadLink && (
              <a
                href={threadLink}
                target="_blank"
                rel="noopener noreferrer"
                className={subtleBtn}
              >
                Discord 스레드 열기 ↗
              </a>
            )}
            {canManage && (
              <Link href={`/songs/${song.id}/edit`} className={subtleBtn}>
                곡 정보 수정
              </Link>
            )}
          </div>
        )}
      </header>

      {/* ---------- 참여 안내 배너 ---------- */}
      {!myRow && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-foreground/40 p-4">
          <p className="text-sm">아직 이 곡에 참여하지 않았습니다.</p>
          <Link href={tabHref("members")} className={primaryBtn}>
            참여 요청하기
          </Link>
        </div>
      )}
      {myRow?.status === "invited" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-foreground/40 p-4">
          <p className="text-sm">이 곡에 초대받았습니다.</p>
          <Link href={tabHref("members")} className={primaryBtn}>
            응답하러 가기
          </Link>
        </div>
      )}

      {/* ---------- 탭 ---------- */}
      <nav
        className="-mb-2 flex gap-1 overflow-x-auto border-b border-border"
        aria-label="곡 상세 탭"
      >
        {tabs.map((t) => {
          const on = t.key === tab;
          return (
            <Link
              key={t.key}
              href={tabHref(t.key)}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={
                "-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors " +
                (on
                  ? "border-accent font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground")
              }
            >
              {t.label}
              {t.key === "members" && attention > 0 && (
                <span className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">
                  {attention}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* ---------- 개요 ---------- */}
      {tab === "overview" && (
        <>
          <Suspense
            fallback={<div className="h-24 animate-pulse rounded-xl bg-muted" />}
          >
            <LeadSection songId={song.id} canManage={canManage} />
          </Suspense>

          <section className={card}>
            <h2 className="font-semibold">소개</h2>
            {song.description ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {song.description}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                아직 설명이 없습니다.
              </p>
            )}
          </section>

          <section className={card}>
            <h2 className="font-semibold">분류</h2>
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">장르</span>
              {genreIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {genreIds.map((g) => (
                    <span key={g} className={chip}>
                      {labelOf.get(g) ?? "?"}
                    </span>
                  ))}
                </div>
              ) : (
                <span>미정</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">구하는 역할</span>
              {seekingIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {seekingIds.map((g) => (
                    <span
                      key={g}
                      className="rounded border border-foreground/50 px-2 py-0.5 text-xs font-medium"
                    >
                      {labelOf.get(g) ?? "?"}
                    </span>
                  ))}
                </div>
              ) : (
                <span>없음</span>
              )}
            </div>
          </section>

          <section className={card}>
            <h2 className="font-semibold">레퍼런스</h2>
            {refs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                등록된 레퍼런스가 없습니다.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border text-sm">
                {refs.map((r) => {
                  const link = safeUrl(r.url);
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-baseline gap-x-2 py-2 first:pt-0 last:pb-0"
                    >
                      {link ? (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium underline"
                        >
                          {r.title} ↗
                        </a>
                      ) : (
                        <span className="font-medium">{r.title}</span>
                      )}
                      {r.note && (
                        <span className="text-muted-foreground">{r.note}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {/* ---------- 참여 ---------- */}
      {tab === "members" && (
        <>
          {myRow?.status !== "active" && myParticipation}

          <section className={card}>
            <h2 className="font-semibold">참여자 ({active.length}명)</h2>
            {active.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                현재 참여 중인 사람이 없습니다.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {active.map((m) => {
                  const isMe = m.user_id === userId;
                  const isThisLeader = m.user_id === song.leader_id;
                  return (
                    <li key={m.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium">{m.user_display_name}</span>
                        {isThisLeader && (
                          <span className="rounded border border-border px-2 py-0.5 text-xs">
                            리더
                          </span>
                        )}
                        <span className="text-muted-foreground">
                          {roleText(m.id)}
                        </span>
                        {m.joined_at && (
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(m.joined_at)} 참여
                          </span>
                        )}
                      </div>

                      {isMe && (
                        <details className="text-sm">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            내 역할 수정
                          </summary>
                          <InlineAction
                            action={setMyRolesAction}
                            className="mt-3 flex flex-col gap-3"
                          >
                            <input type="hidden" name="member" value={m.id} />
                            <CheckGroup
                              name="roles"
                              options={activeOrKept(
                                groups.song_role,
                                roleIdsOf(m.id)
                              )}
                              checked={roleIdsOf(m.id).map(String)}
                            />
                            <div>
                              <button type="submit" className={subtleBtn}>
                                내 역할 저장
                              </button>
                            </div>
                          </InlineAction>
                        </details>
                      )}

                      {isOwner && !isThisLeader && (
                        <InlineAction action={removeParticipantAction}>
                          <input type="hidden" name="member" value={m.id} />
                          <button type="submit" className={subtleBtn}>
                            참여자 제거 (어드민)
                          </button>
                        </InlineAction>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {inactiveParticipants.length > 0 && (
            <section className={card}>
              <h2 className="font-semibold">
                비활성 참여자 ({inactiveParticipants.length}명)
              </h2>
              <p className="text-xs text-muted-foreground">
                활동을 쉬고 있는 멤버입니다. 참여 기록은 그대로 남고, 합의·샘플
                확인 대상에서는 제외됩니다. 다시 활동하면 자동으로 돌아옵니다.
              </p>
              <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                {inactiveParticipants.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2">
                    <span>{m.user_display_name}</span>
                    {m.user_id === song.leader_id && (
                      <span className="rounded border border-border px-2 py-0.5 text-xs">
                        리더 공석
                      </span>
                    )}
                    <span>{roleText(m.id)}</span>
                    {isOwner && m.user_id !== song.leader_id && (
                      <InlineAction action={removeParticipantAction}>
                        <input type="hidden" name="member" value={m.id} />
                        <button type="submit" className={subtleBtn}>
                          참여자 제거 (어드민)
                        </button>
                      </InlineAction>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {myRow?.status === "active" && myParticipation}

          {canManage && (
            <section className={card}>
              <h2 className="font-semibold">
                리더 관리 {isOwner && !isLeader && "(어드민 권한)"}
              </h2>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">
                  참여 요청 ({requests.length})
                </h3>
                {requests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    대기 중인 요청이 없습니다.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {requests.map((m) => (
                      <li
                        key={m.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <InlineAction
                          action={respondRequestAction}
                          className="flex flex-col gap-2"
                        >
                          <input type="hidden" name="member" value={m.id} />
                          <p className="text-sm">
                            <span className="font-medium">
                              {m.user_display_name}
                            </span>{" "}
                            · 희망 역할: {roleText(m.id)} ·{" "}
                            {formatDateTime(m.created_at)}
                          </p>
                          {m.request_message && (
                            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                              {m.request_message}
                            </p>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              name="approve"
                              value="1"
                              className={primaryBtn}
                            >
                              승인
                            </button>
                            <button
                              type="submit"
                              name="approve"
                              value="0"
                              className={subtleBtn}
                            >
                              거절
                            </button>
                          </div>
                        </InlineAction>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">
                  보낸 초대 ({invites.length})
                </h3>
                {invites.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    응답 대기 중인 초대가 없습니다.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {invites.map((m) => (
                      <li
                        key={m.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <InlineAction
                          action={cancelInviteAction}
                          className="flex flex-wrap items-center gap-3"
                        >
                          <input type="hidden" name="member" value={m.id} />
                          <span className="text-sm">
                            {m.user_display_name} ·{" "}
                            {formatDateTime(m.created_at)} 초대
                          </span>
                          <button type="submit" className={subtleBtn}>
                            초대 취소
                          </button>
                        </InlineAction>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">멤버 초대</h3>
                <InlineAction
                  action={inviteAction}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="song" value={song.id} />
                  <select
                    name="target"
                    required
                    defaultValue=""
                    className={selectCls}
                  >
                    <option value="" disabled>
                      초대할 멤버 선택
                    </option>
                    {inviteCandidates.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={primaryBtn}>
                    초대하기
                  </button>
                </InlineAction>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">리더 넘기기</h3>
                <p className="text-xs text-muted-foreground">
                  리더를 넘기면 이 곡의 참여 요청 승인, 초대, 곡 정보 수정
                  권한이 새 리더에게 넘어갑니다.
                </p>
                <InlineAction
                  action={transferLeaderAction}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="song" value={song.id} />
                  <select
                    name="target"
                    required
                    defaultValue=""
                    className={selectCls}
                  >
                    <option value="" disabled>
                      새 리더 선택 (현재 참여자)
                    </option>
                    {transferCandidates.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.user_display_name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={subtleBtn}>
                    리더 변경
                  </button>
                </InlineAction>
              </div>
            </section>
          )}

          {past.length > 0 && (
            <section className={card}>
              <h2 className="font-semibold">지난 참여 이력</h2>
              <p className="text-xs text-muted-foreground">
                볼 수 있는 사람은 본인, 곡 리더, 어드민뿐입니다.
              </p>
              <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                {past.map((m) => (
                  <li key={m.id}>
                    {m.user_display_name} ·{" "}
                    {memberStatusLabel[m.status] ?? m.status}
                    {m.joined_at && ` · ${formatDateTime(m.joined_at)} 참여`}
                    {m.ended_at && ` · ${formatDateTime(m.ended_at)} 종료`}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* ---------- 샘플 ---------- */}
      {tab === "samples" && (
        <Suspense
          fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}
        >
          <SampleSection songId={song.id} userId={userId} />
        </Suspense>
      )}

      {/* ---------- 합의 ---------- */}
      {tab === "agreements" && (
        <Suspense
          fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}
        >
          <AgreementSection songId={song.id} userId={userId} />
        </Suspense>
      )}
      {/* ---------- 피칭 ---------- */}
      {tab === "pitches" && (
        <Suspense
          fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}
        >
          <PitchSection songId={song.id} userId={userId} />
        </Suspense>
      )}
    </>
  );
}

export default function SongDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-10 w-72 animate-pulse rounded-md bg-muted" />
            <div className="h-10 animate-pulse rounded-md bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <SongContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
