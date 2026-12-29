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
  Avatar,
  AvatarStack,
  Icon,
  RoleMark,
  StatusPill,
  btnSecondary,
  statusTone,
} from "@/components/ui";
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
import { NextStepNote } from "@/components/next-step-note";
import { DeleteSongForm } from "@/components/delete-song-form";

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
  {
    key: "overview",
    label: "개요",
    desc: "곡 소개와 분류, 레퍼런스를 한곳에서 봅니다.",
  },
  {
    key: "members",
    label: "참여",
    desc: "누가 어떤 역할로 참여하는지 보고, 참여 요청과 초대를 처리합니다.",
  },
  {
    key: "samples",
    label: "샘플",
    desc: "사용한 샘플의 출처를 기록하고, 참여자가 확인합니다.",
  },
  {
    key: "agreements",
    label: "합의",
    desc: "지분·비용·크레딧 같은 합의 내용을 기록하고, 참여자가 확인합니다.",
  },
  {
    key: "pitches",
    label: "피칭",
    desc: "외부에 제출한 기록과 결과(채택, 불채택 등)를 남깁니다.",
  },
] as const;
type TabKey = (typeof tabs)[number]["key"];
// 각 탭 맨 위에 보여 주는 "다음에 할 일" 안내 (조회 없이 고정 문구)
const nextStep: Partial<Record<TabKey, { to: TabKey; text: string }>> = {
  members: { to: "samples", text: "샘플을 썼다면 기록하러 가기" },
  samples: {
    to: "agreements",
    text: "다음: 합의 남기기 (샘플이 없으면 기록 없이 넘어가도 돼요)",
  },
  agreements: { to: "pitches", text: "다음: 피칭 기록 남기기" },
};

const card = "surface flex flex-col gap-4 p-5";
const h2Cls = "text-[15px] font-semibold";
const chip =
  "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground";
const pillCls = "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium";
const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-point px-3.5 py-1.5 text-sm font-semibold text-point-foreground hover:opacity-90 disabled:opacity-50";
const subtleBtn =
  "rounded-xl border border-border px-3.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50";
const selectCls =
  "field px-3 py-1.5 text-sm";
const inputCls =
  "w-full field px-3 py-2 text-sm";
const subBox = "rounded-xl bg-muted/60 p-3";

async function SongContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; welcome?: string }>;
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
      supabase.rpc("member_directory"),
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
  const statusLabel = labelOf.get(song.status_id) ?? "-";
  const currentTab = tabs.find((t) => t.key === tab) ?? tabs[0];

  // 참여 탭에 표시할 "내가 처리할 것" 개수
  const attention =
    (myRow?.status === "invited" ? 1 : 0) + (canManage ? requests.length : 0);

  const tabHref = (key: TabKey) =>
    key === "overview" ? `/songs/${song.id}` : `/songs/${song.id}?tab=${key}`;

  // ---------- 내 참여 (참여 탭) ----------
  const myParticipation = (
    <section className={card}>
      <h2 className={h2Cls}>내 참여</h2>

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
            className={inputCls}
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
      {/* ---------- 머리띠: 제목·상태·사람·탭 ---------- */}
      <section className="bg-hero">
        <div className="mx-auto max-w-5xl px-6 pt-6">
          <Link
            href="/songs"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <Icon name="arrow" size={14} className="rotate-180" />
            곡 목록
          </Link>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-3xl font-bold tracking-tight">
                {song.title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <StatusPill tone={statusTone(statusLabel)}>
                  {statusLabel}
                </StatusPill>
                {myRow?.status === "active" &&
                  (isLeader ? (
                    <RoleMark>내 곡 · 리더</RoleMark>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Icon name="check" size={12} />
                      참여 중
                    </span>
                  ))}
                {myRow?.status === "invited" && (
                  <span
                    className={
                      pillCls + " bg-point font-bold text-point-foreground"
                    }
                  >
                    초대받음
                  </span>
                )}
                {myRow?.status === "requested" && (
                  <span className={pillCls + " bg-muted text-muted-foreground"}>
                    요청 중
                  </span>
                )}
                {vacant && (
                  <span className={pillCls + " bg-muted text-muted-foreground"}>
                    리더 공석
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                리더 {vacant ? "공석" : leaderName} · 만든 사람{" "}
                {song.created_by_name} · {formatDateTime(song.created_at)}
              </p>
            </div>

            <div className="flex flex-col items-end gap-3">
              <AvatarStack
                names={active.map((m) => m.user_display_name)}
                size={32}
              />
              {(canManage || threadLink) && (
                <div className="flex flex-wrap justify-end gap-2">
                  {threadLink && (
                    <a
                      href={threadLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnSecondary}
                    >
                      Discord 스레드 열기 ↗
                    </a>
                  )}
                  {canManage && (
                    <Link
                      href={`/songs/${song.id}/edit`}
                      className={btnSecondary}
                    >
                      곡 정보 수정
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 참여 안내 */}
          {!myRow && (
            <div className="surface mt-5 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm">아직 이 곡에 참여하지 않았습니다.</p>
              <Link href={tabHref("members")} className={primaryBtn}>
                참여 요청하기
              </Link>
            </div>
          )}
          {myRow?.status === "invited" && (
            <div className="surface mt-5 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm">이 곡에 초대받았습니다.</p>
              <Link href={tabHref("members")} className={primaryBtn}>
                응답하러 가기
              </Link>
            </div>
          )}

          {/* 탭 */}
          <nav
            className="-ml-4 mt-6 flex gap-1 overflow-x-auto"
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
                    "relative shrink-0 px-4 py-3 text-sm " +
                    (on
                      ? "font-semibold text-foreground after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full after:bg-point"
                      : "text-muted-foreground hover:text-foreground")
                  }
                >
                  {t.label}
                  {t.key === "members" && attention > 0 && (
                    <span className="ml-1.5 rounded-full bg-point px-1.5 py-0.5 text-xs font-semibold text-point-foreground">
                      {attention}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8">
        {sp.welcome === "1" && isLeader && tab === "overview" && (
          <NextStepNote
            title="곡을 만들었어요"
            links={[
              { href: tabHref("members"), label: "멤버 초대하기" },
              ...(threadLink
                ? []
                : [
                    {
                      href: `/songs/${song.id}/edit`,
                      label: "Discord 링크 넣기",
                    },
                  ]),
            ]}
          >
            같이 할 멤버는 이 곡 페이지에서 직접 [참여 요청하기]를 누르거나,
            리더가 참여 탭에서 초대할 수 있어요.
            {threadLink
              ? ""
              : " Discord 스레드 링크를 넣어 두면 다들 바로 찾아와요."}
          </NextStepNote>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
  <p className="text-sm text-muted-foreground">{currentTab.desc}</p>
  {nextStep[tab] && (
    <Link
      href={tabHref(nextStep[tab]!.to)}
      scroll={false}
      className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      {nextStep[tab]!.text}
      <Icon name="arrow" size={14} />
    </Link>
  )}
</div>

        {/* ---------- 개요 ---------- */}
        {tab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-6">
              <Suspense
                fallback={
                  <div className="h-24 animate-pulse rounded-2xl bg-muted" />
                }
              >
                <LeadSection songId={song.id} canManage={canManage} />
              </Suspense>

              <section className={card}>
                <h2 className={h2Cls}>소개</h2>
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
                <h2 className={h2Cls}>레퍼런스</h2>
                {refs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    등록된 레퍼런스가 없습니다.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y divide-border/70 text-sm">
                    {refs.map((r) => {
                      const link = safeUrl(r.url);
                      return (
                        <li
                          key={r.id}
                          className="flex flex-wrap items-baseline gap-x-2 py-2.5 first:pt-0 last:pb-0"
                        >
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium underline underline-offset-2"
                            >
                              {r.title} ↗
                            </a>
                          ) : (
                            <span className="font-medium">{r.title}</span>
                          )}
                          {r.note && (
                            <span className="text-muted-foreground">
                              {r.note}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            <aside className="flex min-w-0 flex-col gap-6">
              <section className={card}>
                <h2 className={h2Cls}>분류</h2>
                <div className="flex flex-col gap-1.5 text-sm">
                  <span className="text-xs text-muted-foreground">장르</span>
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
                  <span className="text-xs text-muted-foreground">
                    구하는 역할
                  </span>
                  {seekingIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {seekingIds.map((g) => (
                        <span
                          key={g}
                          className="rounded-full bg-point/15 px-2.5 py-0.5 text-xs font-semibold text-point-text"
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
                <div className="flex items-center justify-between gap-2">
                  <h2 className={h2Cls}>참여자 ({active.length}명)</h2>
                  <Link
                    href={tabHref("members")}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    참여 탭에서 보기
                  </Link>
                </div>
                {active.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    아직 참여 중인 사람이 없습니다.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {active.map((m) => (
                      <li key={m.id} className="flex items-center gap-2.5">
                        <Avatar name={m.user_display_name} size={30} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-medium">
                            {m.user_display_name}
                            {m.user_id === song.leader_id && (
                              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                리더
                              </span>
                            )}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {roleText(m.id)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        )}

        {tab === "overview" && canManage && (
          <DeleteSongForm songId={song.id} isOwner={isOwner} />
        )}

        {/* ---------- 참여 ---------- */}
        {tab === "members" && (
          <div className="flex max-w-3xl flex-col gap-6">
            {myRow?.status !== "active" && myParticipation}

            <section className={card}>
              <h2 className={h2Cls}>참여자 ({active.length}명)</h2>
              {active.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  현재 참여 중인 사람이 없습니다.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-border/70">
                  {active.map((m) => {
                    const isMe = m.user_id === userId;
                    const isThisLeader = m.user_id === song.leader_id;
                    return (
                      <li
                        key={m.id}
                        className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar name={m.user_display_name} size={36} />
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                              <span className="font-semibold">
                                {m.user_display_name}
                              </span>
                              {isThisLeader && <RoleMark>리더</RoleMark>}
                              <span className="text-muted-foreground">
                                {roleText(m.id)}
                              </span>
                            </div>
                            {m.joined_at && (
                              <span className="text-xs text-muted-foreground">
                                {formatDateTime(m.joined_at)} 참여
                              </span>
                            )}
                          </div>
                        </div>

                        {(isMe || (isOwner && !isThisLeader)) && (
                          <div className="flex flex-col gap-2 pl-12">
                            {isMe && (
                              <details className="text-sm">
                                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                                  내 역할 수정
                                </summary>
                                <InlineAction
                                  action={setMyRolesAction}
                                  className="mt-3 flex flex-col gap-3"
                                >
                                  <input
                                    type="hidden"
                                    name="member"
                                    value={m.id}
                                  />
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
                              <details className="text-sm">
                                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                                  관리 (어드민)
                                </summary>
                                <div className="mt-2">
                                  <InlineAction action={removeParticipantAction}>
                                    <input
                                      type="hidden"
                                      name="member"
                                      value={m.id}
                                    />
                                    <button type="submit" className={subtleBtn}>
                                      참여자 제거 (어드민)
                                    </button>
                                  </InlineAction>
                                </div>
                              </details>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {inactiveParticipants.length > 0 && (
              <section className={card}>
                <h2 className={h2Cls}>
                  비활성 참여자 ({inactiveParticipants.length}명)
                </h2>
                <p className="text-xs text-muted-foreground">
                  활동을 쉬고 있는 멤버입니다. 참여 기록은 그대로 남고,
                  합의·샘플 확인 대상에서는 제외됩니다. 다시 활동하면 자동으로
                  돌아옵니다.
                </p>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                  {inactiveParticipants.map((m) => (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span>{m.user_display_name}</span>
                      {m.user_id === song.leader_id && (
                        <span
                          className={pillCls + " bg-muted text-muted-foreground"}
                        >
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
                <h2 className={h2Cls}>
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
                        <li key={m.id} className={subBox}>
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
                        <li key={m.id} className={subBox}>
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
                <h2 className={h2Cls}>지난 참여 이력</h2>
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
          </div>
        )}

        {/* ---------- 샘플 ---------- */}
        {tab === "samples" && (
          <div className="max-w-3xl">
            <Suspense
              fallback={
                <div className="h-40 animate-pulse rounded-2xl bg-muted" />
              }
            >
              <SampleSection songId={song.id} userId={userId} />
            </Suspense>
          </div>
        )}

        {/* ---------- 합의 ---------- */}
        {tab === "agreements" && (
          <div className="max-w-3xl">
            <Suspense
              fallback={
                <div className="h-40 animate-pulse rounded-2xl bg-muted" />
              }
            >
              <AgreementSection songId={song.id} userId={userId} />
            </Suspense>
          </div>
        )}

        {/* ---------- 피칭 ---------- */}
        {tab === "pitches" && (
          <div className="max-w-3xl">
            <Suspense
              fallback={
                <div className="h-40 animate-pulse rounded-2xl bg-muted" />
              }
            >
              <PitchSection songId={song.id} userId={userId} />
            </Suspense>
          </div>
        )}
      </div>
    </>
  );
}

export default function SongDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; welcome?: string }>;
}) {
  return (
    <main>
      <Suspense
        fallback={
          <>
            <div className="bg-hero">
              <div className="mx-auto max-w-5xl px-6 pb-10 pt-6">
                <div className="h-4 w-16 animate-pulse rounded bg-card/60" />
                <div className="mt-4 h-9 w-72 animate-pulse rounded-lg bg-card/60" />
                <div className="mt-4 h-5 w-48 animate-pulse rounded bg-card/60" />
              </div>
            </div>
            <div className="mx-auto max-w-5xl px-6 py-8">
              <div className="h-48 animate-pulse rounded-2xl bg-muted" />
            </div>
          </>
        }
      >
        <SongContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
