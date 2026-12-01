import { Suspense } from "react";
import { LoginButton } from "@/components/login-button";
import { LoginError } from "@/components/login-error";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">로그인</h1>
      <p className="text-muted-foreground">
        팀 멤버 전용 공간입니다. Discord 계정으로 로그인해 주세요.
      </p>
      <Suspense fallback={null}>
        <LoginError />
      </Suspense>
      <div>
        <LoginButton />
      </div>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
