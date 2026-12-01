import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  requireAccess,
  roleLabel,
  statusLabel,
  type Role,
  type Status,
} from "@/lib/auth/session";
import { ActionForm } from "@/components/action-form";
import { ThemeToggle } from "@/components/theme-toggle";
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

const primaryBtn =
  "rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground disabled:opacity-50";
const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50";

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

  return (
    <li className="flex flex-col gap-3 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium">
          {m.display_name}
          <span className="ml-2 text-xs text-muted-foreground">
            {roleLabel[m.role]}
            {m.status !== "active" ? ` · ${statusLabel[m.status]}` : ""}
          </span>
        </p>
        <p className="break-all text-xs text-muted-foreground">
          Discord ID: {m.discord_id ?? "확인 안 됨"} · 가입{" "}
          {formatDate(m.created_at)}
        </p>
        {isPending && (
          <p className="text-xs text-muted-foreground">
            {consentOk ? "동의 완료" : "동의 미완료 (승인 불가)"}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-2">
        {isPending && (
          <>
            <ActionForm action={approveMemberAction}>
              <input type="hidden" name="target" value={m.id} />
              <button type="submit" className={primaryBtn}>
                {m.status === "rejected" ? "다시 승인" : "승인"}
              </button>
            </ActionForm>
            {m.status === "active" && (
              <ActionForm action={rejectMemberAction}>
                <input type="hidden" name="target" value={m.id} />
                <button type="submit" className={subtleBtn}>
                  거절
                </button>
              </ActionForm>
            )}
          </>
        )}

        {viewerIsOwner && !isPending && m.role !== "owner" && (
          <>
            <ActionForm action={setRoleAction} className="flex items-center gap-2">
              <input type="hidden" name="target" value={m.id} />
              <select
                name="role"
                defaultValue={m.role}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
              >
                <option value="member">멤버</option>
                <option value="manager">관리자</option>
              </select>
              <button type="submit" className={subtleBtn}>
                권한 변경
              </button>
            </ActionForm>
            <ActionForm action={setStatusAction}>
              <input type="hidden" name="target" value={m.id} />
              <input
                type="hidden"
                name="status"
                value={m.status === "active" ? "inactive" : "active"}
              />
              <button type="submit" className={subtleBtn}>
                {m.status === "active" ? "비활성화" : "활성화"}
              </button>
            </ActionForm>
          </>
        )}
      </div>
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

  // 승인 대기자의 동의 완료 여부 계산
  const pendingIds = members.filter((m) => m.role === "pending").map((m) => m.id);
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

  const waiting = members.filter((m) => m.role === "pending");
  const regular = members.filter((m) => m.role !== "pending");

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">승인 대기 ({waiting.length})</h2>
        {waiting.length === 0 ? (
          <p className="text-sm text-muted-foreground">대기 중인 신청이 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-2">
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

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">멤버 ({regular.length})</h2>
        <ul className="flex flex-col gap-2">
          {regular.map((m) => (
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
    </>
  );
}

export default function MembersPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">멤버 관리</h1>
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← 홈으로
        </Link>
      </div>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <MembersPanel />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
