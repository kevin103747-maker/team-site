import Link from "next/link";
import { getSessionInfo, roleLabel } from "@/lib/auth/session";
import { NavLinks } from "@/components/nav-links";
import { UserMenu } from "@/components/user-menu";
import { ThemeSwitch } from "@/components/theme-switch";
import { LogoutButton } from "@/components/logout-button";

function HeaderShell({ children }: { children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-6">
        {children}
      </div>
    </header>
  );
}

function Brand() {
  return (
    <Link href="/" className="text-base font-bold tracking-tight">
      팀 작업실
    </Link>
  );
}

// 로그인 정보를 불러오는 동안 보여줄 뼈대
export function HeaderFallback() {
  return (
    <HeaderShell>
      <span className="text-base font-bold tracking-tight">팀 작업실</span>
    </HeaderShell>
  );
}

export async function AppHeader() {
  const info = await getSessionInfo();
  const profile = info?.profile ?? null;
  const canUse =
    !!info &&
    !!profile &&
    info.consented &&
    profile.status === "active" &&
    profile.role !== "pending";

  // 로그인 전, 승인 대기, 동의 전 → 최소한의 상단바
  if (!profile || !canUse) {
    return (
      <HeaderShell>
        <Brand />
        <div className="flex items-center gap-2">
          {info && <LogoutButton />}
          <ThemeSwitch className="w-44" />
        </div>
      </HeaderShell>
    );
  }

  const isManager = profile.role === "manager" || profile.role === "owner";
  const isOwner = profile.role === "owner";
  const adminItems = [
    ...(isManager ? [{ href: "/admin/members", label: "멤버 관리" }] : []),
    ...(isOwner
      ? [
          { href: "/admin/settings", label: "목록·설정 관리" },
          { href: "/admin/policy", label: "운영방침 게시" },
          { href: "/admin/export", label: "데이터 내보내기" },
        ]
      : []),
  ];

  return (
    <HeaderShell>
      <div className="flex items-center gap-4">
        <Brand />
        <NavLinks />
      </div>
      <UserMenu
        name={profile.display_name}
        role={roleLabel[profile.role]}
        adminItems={adminItems}
      />
    </HeaderShell>
  );
}
