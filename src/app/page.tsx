import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";

async function HomeContent() {
  const { profile } = await requireAccess("member");
  const isManager = profile.role === "manager" || profile.role === "owner";

  return (
    <>
      <p>
        안녕하세요, <strong>{profile.display_name}</strong> 님{" "}
        <span className="ml-1 rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
          {roleLabel[profile.role]}
        </span>
      </p>
      <p className="text-sm text-muted-foreground">
        (임시 화면입니다. 곡과 기록 기능은 다음 단계에서 만듭니다.)
      </p>
      {isManager && (
        <div>
          <Link
            href="/admin/members"
            className="inline-block rounded-md border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            멤버 관리
          </Link> <Link href="/songs">곡 목록</Link>
        </div>
      )}
            {profile.role === "owner" && (
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/settings"
            className="inline-block rounded-md border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            목록·설정 관리
          </Link>
          <Link
            href="/admin/policy"
            className="inline-block rounded-md border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            운영방침 게시
          </Link>
        </div>
      )}
      <div>
        <Link
          href="/policy"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          운영방침 보기
        </Link>
      </div>
      <div>
        <LogoutButton />
      </div>
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">팀 작업실</h1>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <HomeContent />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
