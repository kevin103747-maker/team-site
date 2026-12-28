import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  requireAccess,
  roleLabel,
  statusLabel,
  type Role,
  type Status,
} from "@/lib/auth/session";
import { ActionForm } from "@/components/action-form";
import { AdminShell } from "@/components/admin-shell";
import { LedSongsNote } from "@/components/led-songs-note";
import {
  Avatar,
  EmptyLine,
  PermChip,
  SectionHeading,
  StatusPill,
} from "@/components/ui";
import {
  approveMemberAction,
  rejectMemberAction,
  setRoleAction,
  setStatusAction,
} from "./actions";

type Member = {
  id: string;
  display_name: string;
  discord_id: string | null;
  role: Role;
  status: Status;
  created_at: string;
};

const smallPrimary =
  "inline-flex items-center rounded-lg bg-point px-3 py-1.5 text-sm font-semibold text-point-foreground hover:opacity-90 disabled:opacity-50";
const smallBtn =
  "inline-flex items-center rounded-lg border border-foreground/25 px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50";

const rank: Record<Role, number> = {
  owner: 3,
  manager: 2,
  member: 1,
  pending: 0,
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

function MemberRow({
  m,
  viewerIsOwner,
  consentOk,
}: {
  m: Member;
  viewerIsOwner: boolean;
  consentOk: boolean;
}) {
  const isPending = m.role === "pending";
  const canManage = viewerIsOwner && !isPending && m.role !== "owner";

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={m.display_name} size={36} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {m.display_name}
              <PermChip>{roleLabel[m.role]}</PermChip>
              {m.status !== "active" && (
                <StatusPill tone="gray">{statusLabel[m.status]}</StatusPill>
              )}
            </p>
            <p className="mt-0.5 break-all text-xs text-muted-foreground">
              Discord ID {m.discord_id ?? "확인 안 됨"} · 가입{" "}
              {formatDate(m.created_at)}
            </p>
            {isPending && (
              <div className="mt-1.5">
                <StatusPill tone={consentOk ? "green" : "orange"}>
                  {consentOk ? "동의 완료" : "동의 미완료 (승인 불가)"}
                </StatusPill>
              </div>
            )}
          </div>
        </div>

        {isPending && (
          <div className="flex flex-wrap items-start gap-2">
            <ActionForm action={approveMemberAction}>
              <input type="hidden" name="target" value={m.id} />
              <button type="submit" className={smallPrimary}>
                {m.status === "rejected" ? "다시 승인" : "승인"}
              </button>
            </ActionForm>
            {m.status === "active" && (
              <ActionForm action={rejectMemberAction}>
                <input type="hidden" name="target" value={m.id} />
                <button type="submit" className={smallBtn}>
                  거절
                </button>
              </ActionForm>
            )}
          </div>
        )}
      </div>

      {canManage && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            관리
          </summary>
          <div className="mt-3 flex flex-col gap-3 rounded-xl bg-muted/60 p-4">
            <LedSongsNote userId={m.id} status={m.status} />
            <ActionForm
              action={setRoleAction}
              className="flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="target" value={m.id} />
              <select
                name="role"
                defaultValue={m.role}
                aria-label="권한"
                className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
              >
                <option value="member">멤버</option>
                <option value="manager">관리자</option>
              </select>
              <button type="submit" className={smallBtn}>
                권한 변경
              </button>
            </ActionForm>

            <div className="flex flex-col gap-1.5 border-t border-border pt-3">
              <ActionForm action={setStatusAction}>
                <input type="hidden" name="target" value={m.id} />
                <input
                  type="hidden"
                  name="status"
                  value={m.status === "active" ? "inactive" : "active"}
                />
                <button type="submit" className={smallBtn}>
                  {m.status === "active" ? "비활성화" : "다시 활성화"}
                </button>
              </ActionForm>
              {m.status === "active" && (
                <p className="text-xs text-muted-foreground">
                  비활성화하면 사이트를 이용할 수 없고(대기 화면으로 이동), 리더인
                  곡은 &quot;리더 공석&quot;으로 표시됩니다. 기록은 그대로 남고
                  언제든 다시 활성화할 수 있습니다.
                </p>
              )}
            </div>
          </div>
        </details>
      )}
    </li>
  );
}

async function MembersPanel() {
  const { profile } = await requireAccess("manager");
  const viewerIsOwner = profile.role === "owner";
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, discord_id, role, status, created_at")
    .order("created_at", { ascending: true });
  const members = (data ?? []) as Member[];

  // 승인 대기자(거절된 계정 포함)의 동의 완료 여부 계산
  const pendingIds = members
    .filter((m) => m.role === "pending")
    .map((m) => m.id);
  const consentedIds = new Set<string>();

  if (pendingIds.length > 0) {
    const { data: policy } = await supabase
      .from("policy_versions")
      .select("version, consent_items")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (policy) {
      const needed = new Set(
        (policy.consent_items as { type: string }[]).map((i) => i.type)
      ).size;
      const { data: rows } = await supabase
        .from("consents")
        .select("user_id")
        .eq("policy_version", policy.version)
        .in("user_id", pendingIds);

      const counts = new Map<string, number>();
      (rows ?? []).forEach((r: { user_id: string }) =>
        counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1)
      );
      counts.forEach((count, id) => {
        if (count >= needed) consentedIds.add(id);
      });
    }
  }

  const waiting = members.filter(
    (m) => m.role === "pending" && m.status !== "rejected"
  );
  const rejected = members.filter(
    (m) => m.role === "pending" && m.status === "rejected"
  );
  const activeMembers = members
    .filter((m) => m.role !== "pending" && m.status === "active")
    .sort((a, b) => rank[b.role] - rank[a.role]);
  const inactive = members.filter(
    (m) => m.role !== "pending" && m.status !== "active"
  );

  return (
    <>
      <section
        className={
          "surface flex flex-col gap-4 p-5 " +
          (waiting.length > 0 ? "ring-1 ring-orange-400/60" : "")
        }
      >
        <SectionHeading icon="inbox" title="승인 대기" count={waiting.length} />
        {waiting.length === 0 ? (
          <EmptyLine>대기 중인 신청이 없습니다.</EmptyLine>
        ) : (
          <ul className="flex flex-col divide-y divide-border/70">
            {waiting.map((m) => (
              <MemberRow
                key={m.id}
                m={m}
                viewerIsOwner={viewerIsOwner}
                consentOk={consentedIds.has(m.id)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="surface flex flex-col gap-4 p-5">
        <SectionHeading
          icon="users"
          title={`멤버 (${activeMembers.length}명)`}
        />
        <ul className="flex flex-col divide-y divide-border/70">
          {activeMembers.map((m) => (
            <MemberRow
              key={m.id}
              m={m}
              viewerIsOwner={viewerIsOwner}
              consentOk
            />
          ))}
        </ul>
        {!viewerIsOwner && (
          <p className="text-xs text-muted-foreground">
            권한 변경과 활성·비활성 전환은 어드민만 할 수 있습니다.
          </p>
        )}
      </section>

      {(inactive.length > 0 || rejected.length > 0) && (
        <details className="surface p-5">
          <summary className="cursor-pointer text-[15px] font-semibold">
            비활성·거절된 계정 ({inactive.length + rejected.length})
          </summary>
          <ul className="mt-4 flex flex-col divide-y divide-border/70">
            {inactive.map((m) => (
              <MemberRow
                key={m.id}
                m={m}
                viewerIsOwner={viewerIsOwner}
                consentOk
              />
            ))}
            {rejected.map((m) => (
              <MemberRow
                key={m.id}
                m={m}
                viewerIsOwner={viewerIsOwner}
                consentOk={consentedIds.has(m.id)}
              />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

export default function MembersPage() {
  return (
    <AdminShell
      title="멤버 관리"
      desc="가입 신청을 승인하고, 멤버의 권한과 활동 상태를 관리합니다."
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-32 animate-pulse rounded-2xl bg-muted" />
            <div className="h-48 animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <MembersPanel />
      </Suspense>
    </AdminShell>
  );
}
