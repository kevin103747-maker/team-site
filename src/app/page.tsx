import { Suspense } from "react";
import Link from "next/link";
import { requireAccess, roleLabel } from "@/lib/auth/session";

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
      <p className="text-lg">
        안녕하세요, <strong>{profile.display_name}</strong> 님{" "}
        <span className="ml-1 rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
          {roleLabel[profile.role]}
        </span>
      </p>

      <section className="grid gap-3 sm:grid-cols-2">
        <CardLink
          href="/songs"
          title="곡 목록"
          desc="참여할 곡 찾아보기"
        />
        <CardLink
          href="/songs/new"
          title="새 곡 등록"
          desc="새 곡 페이지 만들기"
        />
        <CardLink
          href="/policy"
          title="운영방침"
          desc="팀 운영방침 확인"
        />
      </section>
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <Suspense
        fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
