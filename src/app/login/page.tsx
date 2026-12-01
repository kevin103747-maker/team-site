import { LoginButton } from "@/components/login-button";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">로그인</h1>
      <p className="text-muted-foreground">
        팀 멤버 전용 공간입니다. Discord 계정으로 로그인해 주세요.
      </p>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">
          로그인에 실패했습니다. 다시 시도해 주세요.
        </p>
      )}
      <div>
        <LoginButton />
      </div>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
