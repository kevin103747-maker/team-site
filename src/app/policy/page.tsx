import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionInfo } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";

async function PolicyContent() {
  const info = await getSessionInfo();
  if (!info) redirect("/login");

  const supabase = await createClient();
  const { data: policy } = await supabase
    .from("policy_versions")
    .select("version, title, body, created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!policy) {
    return <p className="text-muted-foreground">등록된 운영방침이 없습니다.</p>;
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {policy.title} · {policy.version} · 게시{" "}
        {new Date(policy.created_at).toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
        })}
      </p>
      {policy.body ? (
        <div className="whitespace-pre-wrap text-sm leading-relaxed">
          {policy.body}
        </div>
      ) : (
        <p className="text-muted-foreground">본문이 아직 등록되지 않았습니다.</p>
      )}
    </>
  );
}

export default function PolicyPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">운영방침</h1>
        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← 홈으로
        </Link>
      </div>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <PolicyContent />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
