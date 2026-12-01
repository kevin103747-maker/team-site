import { Suspense } from "react";
import { AuthStatus } from "@/components/auth-status";
import { ThemeToggle } from "@/components/theme-toggle";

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
        <AuthStatus />
      </Suspense>

      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
