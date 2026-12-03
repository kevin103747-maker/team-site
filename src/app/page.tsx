import { Suspense } from "react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth/session";

function CardLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-1 rounded-xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-foreground/40"
    >
      <span className="font-semibold">{title}</span>
      <span className="text-sm text-muted-foreground">{desc}</span>
    </Link>
  );
}

async function HomeContent() {
  const { profile } = await requireAccess("member");

  return (
    <>
      <section className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {profile.display_name} 님, 어서 오세요
        </h1>
        <p className="text-muted-foreground">오늘은 어떤 곡을 만져볼까요?</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <CardLink
          href="/songs"
          title="곡 둘러보기"
          desc="참여하고 싶은 곡을 찾아보세요"
        />
        <CardLink
          href="/songs/new"
          title="새 곡 올리기"
          desc="아이디어가 생겼다면 바로 시작해요"
        />
        <CardLink
          href="/policy"
          title="운영방침"
          desc="팀 약속이 궁금할 때 다시 볼 수 있어요"
        />
      </section>

      <p className="text-sm text-muted-foreground">
        곧 이 자리에 &quot;내가 확인할 것&quot;이 모일 예정이에요.
      </p>
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10">
      <Suspense
        fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
