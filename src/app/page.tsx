import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as unknown as
    | { email?: string; user_metadata?: Record<string, unknown> }
    | undefined;

  const meta = claims?.user_metadata ?? {};
  const displayName =
    (meta.full_name as string | undefined) ??
    (meta.name as string | undefined) ??
    claims?.email ??
    "이름 없음";

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">팀 작업실</h1>

      {claims ? (
        <>
          <p>
            로그인됨: <strong>{displayName}</strong>
          </p>
          <p className="text-sm text-muted-foreground">
            (임시 화면입니다. 권한과 승인 절차는 다음 단계에서 만듭니다.)
          </p>
          <div>
            <LogoutButton />
          </div>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">로그인이 필요합니다.</p>
          <div>
            <Link
              href="/login"
              className="inline-block rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground"
            >
              로그인 페이지로
            </Link>
          </div>
        </>
      )}

      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
