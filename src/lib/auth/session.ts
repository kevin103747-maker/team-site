import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "manager" | "member" | "pending";
export type Status = "active" | "inactive" | "rejected";

export type Profile = {
  id: string;
  discord_id: string | null;
  display_name: string;
  role: Role;
  status: Status;
};

export const roleLabel: Record<Role, string> = {
  owner: "어드민",
  manager: "관리자",
  member: "멤버",
  pending: "대기자",
};

export const statusLabel: Record<Status, string> = {
  active: "활동 중",
  inactive: "비활성",
  rejected: "승인 거절",
};

const rank: Record<Role, number> = {
  pending: 0,
  member: 1,
  manager: 2,
  owner: 3,
};

export type SessionInfo = {
  userId: string;
  profile: Profile | null;
  consented: boolean;
};

async function loadSessionInfo(): Promise<SessionInfo | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as unknown as { sub?: string } | undefined;
  const userId = claims?.sub;
  if (!userId) return null;

  const [profileResult, consentResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, discord_id, display_name, role, status")
      .eq("id", userId)
      .maybeSingle(),
    supabase.rpc("has_current_consents"),
  ]);

  return {
    userId,
    profile: (profileResult.data as Profile | null) ?? null,
    consented: consentResult.data === true,
  };
}

// 페이지 맨 위에서 호출합니다. 자격이 없으면 알맞은 화면으로 보냅니다.
// 이것은 화면 안내용이고, 실제 보안은 DB 규칙이 담당합니다.
export async function requireAccess(minRole: Role = "member") {
  const info = await getSessionInfo();
  if (!info) redirect("/login");

  const { profile } = info;
  if (!profile || profile.status === "rejected") redirect("/pending");
  if (!info.consented) redirect("/consent");
  if (profile.status !== "active" || profile.role === "pending") {
    redirect("/pending");
  }
  if (rank[profile.role] < rank[minRole]) redirect("/");

  return { userId: info.userId, profile };
}

// 같은 요청 안에서는 한 번만 조회합니다 (상단바와 본문이 각각 부르던 것을 합침)
export const getSessionInfo = cache(loadSessionInfo);