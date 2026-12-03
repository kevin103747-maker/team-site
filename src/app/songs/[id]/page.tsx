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
import { ActionForm } from "@/components/action-form";
import { CheckGroup } from "@/components/check-group";
import { ThemeToggle } from "@/components/theme-toggle";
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

const primaryBtn =
  "rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground disabled:opacity-50";
const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50";
const selectCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

async function SongContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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

  const active = members.filter((m) => m.status === "active");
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

  const allRoleOptions = groupsRoleOptions();
  function groupsRoleOptions() {
    return activeOrKept(groups.song_role);
  }

  const threadLink = safeUrl(song.thread_url);

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-bold">{song.title}</h1>
          <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
            {labelOf.get(song.status_id) ?? "-"}
          </span>
          {vacant && (
            <span className="rounded border border-border px-2 py-0.5 text-xs">
              리더 공석
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          리더: {vacant ? "공석" : leaderName} · 만든 사람 {song.created_by_name} ·{" "}
          {formatDateTime(song.created_at)}
        </p>
        {canManage && (
          <div>
            <Link href={`/songs/${song.id}/edit`} className={subtleBtn}>
              곡 정보 수정
            </Link>
          </div>
        )}
        {song.description && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {song.description}
          </p>
        )}
        <p className="text-sm">
          장르:{" "}
          {genreIds.length > 0
            ? genreIds.map((g) => labelOf.get(g) ?? "?").join(", ")
            : "미정"}
        </p>
        <p className="text-sm">
          구하는 역할:{" "}
          {seekingIds.length > 0
            ? seekingIds.map((g) => labelOf.get(g) ?? "?").join(", ")
            : "없음"}
        </p>
        {threadLink && (
          <p className="text-sm">
            <a
              href={threadLink}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Discord 스레드 열기
            </a>
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">레퍼런스</h2>
        {refs.length === 0 ? (
          <p className="text-sm text-muted-foreground">등록된 레퍼런스가 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {refs.map((r) => {
              const link = safeUrl(r.url);
              return (
                <li key={r.id}>
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {r.title}
                    </a>
                  ) : (
                    r.title
                  )}
                  {r.note && (
                    <span className="text-muted-foreground"> · {r.note}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">참여자 ({active.length}명)</h2>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            현재 참여 중인 사람이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {active.map((m) => {
              const isMe = m.user_id === userId;
              const isThisLeader = m.user_id === song.leader_id;
              return (
                <li
                  key={m.id}
                  className="flex flex-col gap-2 rounded-md border border-border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{m.user_display_name}</span>
                    {isThisLeader && (
                      <span className="rounded border border-border px-2 py-0.5 text-xs">
                        리더
                      </span>
                    )}
                    <span className="text-muted-foreground">{roleText(m.id)}</span>
                    {m.joined_at && (
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(m.joined_at)} 참여
                      </span>
                    )}
                  </div>

                  {isMe && (
                    <InlineAction
                      action={setMyRolesAction}
                      className="flex flex-col gap-2"
                    >
                      <input type="hidden" name="member" value={m.id} />
                      <CheckGroup
                        name="roles"
                        options={activeOrKept(groups.song_role, roleIdsOf(m.id))}
                        checked={roleIdsOf(m.id).map(String)}
                      />
                      <div>
                        <button type="submit" className={subtleBtn}>
                          내 역할 저장
                        </button>
                      </div>
                    </InlineAction>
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

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">내 참여</h2>

        {!myRow && (
          <InlineAction
            action={requestJoinAction}
            className="flex flex-col gap-3 rounded-md border border-border p-3"
          >
            <input type="hidden" name="song" value={song.id} />
            <p className="text-sm">이 곡에 참여하고 싶다면 요청을 보내세요. 리더가 승인하면 확정됩니다.</p>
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
            className="flex flex-col gap-3 rounded-md border border-border p-3"
          >
            <input type="hidden" name="member" value={myRow.id} />
            <p className="text-sm">
              이 곡에 초대받았습니다. 수락하면 참여가 확정되고 참여 기록이 남습니다.
              맡을 역할을 골라 주세요.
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
            className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3"
          >
            <input type="hidden" name="member" value={myRow.id} />
            <p className="text-sm">참여 요청을 보냈습니다. 리더의 승인을 기다리는 중입니다.</p>
            <button type="submit" className={subtleBtn}>
              요청 철회
            </button>
          </InlineAction>
        )}

        {myRow?.status === "active" && (
          <InlineAction
            action={leaveSongAction}
            className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3"
          >
            <input type="hidden" name="song" value={song.id} />
            <p className="text-sm">
              나가도 지금까지의 참여 기록은 지워지지 않고 &quot;나감&quot;으로 남습니다.
            </p>
            <button type="submit" className={subtleBtn}>
              이 곡에서 나가기
            </button>
          </InlineAction>
        )}
      </section>

      {canManage && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">
            리더 관리 {isOwner && !isLeader && "(어드민 권한)"}
          </h2>

          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">참여 요청 ({requests.length})</h3>
            {requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">대기 중인 요청이 없습니다.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {requests.map((m) => (
                  <li key={m.id} className="rounded-md border border-border p-3">
                    <InlineAction
                      action={respondRequestAction}
                      className="flex flex-col gap-2"
                    >
                      <input type="hidden" name="member" value={m.id} />
                      <p className="text-sm">
                        <span className="font-medium">{m.user_display_name}</span> ·
                        희망 역할: {roleText(m.id)} · {formatDateTime(m.created_at)}
                      </p>
                      {m.request_message && (
                        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                          {m.request_message}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button type="submit" name="approve" value="1" className={primaryBtn}>
                          승인
                        </button>
                        <button type="submit" name="approve" value="0" className={subtleBtn}>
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
            <h3 className="text-sm font-medium">보낸 초대 ({invites.length})</h3>
            {invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">응답 대기 중인 초대가 없습니다.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {invites.map((m) => (
                  <li key={m.id} className="rounded-md border border-border p-3">
                    <InlineAction
                      action={cancelInviteAction}
                      className="flex flex-wrap items-center gap-3"
                    >
                      <input type="hidden" name="member" value={m.id} />
                      <span className="text-sm">
                        {m.user_display_name} · {formatDateTime(m.created_at)} 초대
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

          <InlineAction
            action={inviteAction}
            className="flex flex-wrap items-center gap-2"
          >
            <input type="hidden" name="song" value={song.id} />
            <select name="target" required defaultValue="" className={selectCls}>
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

          <InlineAction
            action={transferLeaderAction}
            className="flex flex-wrap items-center gap-2"
          >
            <input type="hidden" name="song" value={song.id} />
            <select name="target" required defaultValue="" className={selectCls}>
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
        </section>
      )}
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">
            샘플 기록을 불러오는 중...
          </p>
        }
      >
        <SampleSection songId={song.id} userId={userId} />
      </Suspense>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">
            합의 기록을 불러오는 중...
          </p>
        }
      >
        <AgreementSection songId={song.id} userId={userId} />
      </Suspense>
      {past.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">지난 참여 이력</h2>
          <p className="text-xs text-muted-foreground">
            볼 수 있는 사람은 본인, 곡 리더, 어드민뿐입니다.
          </p>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {past.map((m) => (
              <li key={m.id}>
                {m.user_display_name} · {memberStatusLabel[m.status] ?? m.status}
                {m.joined_at && ` · ${formatDateTime(m.joined_at)} 참여`}
                {m.ended_at && ` · ${formatDateTime(m.ended_at)} 종료`}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

// 위쪽 import 묶음에 넣지 못한 한 줄입니다. 이 위치에 있어도 정상 동작합니다.
import { InlineAction } from "@/components/inline-action";

export default function SongDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <div>
        <Link
          href="/songs"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← 곡 목록
        </Link>
      </div>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <SongContent params={params} />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}