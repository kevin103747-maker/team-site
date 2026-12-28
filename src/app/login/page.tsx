import { Suspense } from "react";
import { LoginButton } from "@/components/login-button";
import { LoginError } from "@/components/login-error";
import { Icon } from "@/components/ui";

const steps = ["Discord로 로그인", "운영방침 동의", "운영진 승인"];

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col justify-center px-6 pb-16">
      <div className="surface rise flex flex-col gap-6 p-8">
        <div className="flex flex-col gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-point text-point-foreground">
            <Icon name="note" size={22} />
          </span>
          <p className="text-xs tracking-widest text-muted-foreground">
            K-POP PRODUCTION TEAM
          </p>
          <h1 className="text-3xl font-bold tracking-tight">어서 오세요</h1>
          <p className="leading-relaxed text-muted-foreground">
            팀원만 들어올 수 있는 작업실이에요. Discord 계정으로 편하게
            들어오세요.
          </p>
        </div>

        <Suspense fallback={null}>
          <LoginError />
        </Suspense>

        <LoginButton />

        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-muted text-[11px] font-semibold text-foreground/75">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
