import { Suspense } from "react";
import { LoginButton } from "@/components/login-button";
import { LoginError } from "@/components/login-error";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-2xl flex-col justify-center gap-6 px-6 pb-16">
      <div className="flex flex-col gap-2">
        <p className="text-sm tracking-widest text-muted-foreground">
          K-POP PRODUCTION TEAM
        </p>
        <h1 className="text-3xl font-bold tracking-tight">어서 오세요</h1>
        <p className="text-muted-foreground">
          팀원만 들어올 수 있는 작업실이에요. Discord 계정으로 편하게
          들어오세요.
        </p>
      </div>
      <Suspense fallback={null}>
        <LoginError />
      </Suspense>
      <div>
        <LoginButton />
      </div>
    </main>
  );
}
