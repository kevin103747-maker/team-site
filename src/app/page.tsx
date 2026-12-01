import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">팀 작업실</h1>
      <p className="text-muted-foreground">
        준비 중입니다. 팀 멤버 전용 공간으로 곧 열립니다.
      </p>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
