import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionInfo } from "@/lib/auth/session";
import { Markdown, slugify } from "@/components/markdown";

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

  const body: string = policy.body ?? "";
  const headings = body
    .split("\n")
    .filter((line: string) => /^##\s+/.test(line))
    .map((line: string) => line.replace(/^##\s+/, "").trim());

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="rounded border border-border px-2 py-0.5 text-xs">
          {policy.version}
        </span>
        <span>
          {new Date(policy.created_at).toLocaleDateString("ko-KR", {
            timeZone: "Asia/Seoul",
            dateStyle: "long",
          })}{" "}
          게시
        </span>
        <span className="truncate">· {policy.title}</span>
      </div>

      {headings.length > 0 && (
        <details className="rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            목차 ({headings.length}개 조항)
          </summary>
          <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {headings.map((h: string) => (
              <li key={h}>
                <a
                  href={`#${slugify(h)}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {h}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      {body ? (
        <article className="rounded-xl border border-border bg-card p-6">
          <Markdown>{body}</Markdown>
        </article>
      ) : (
        <p className="text-muted-foreground">본문이 아직 등록되지 않았습니다.</p>
      )}
    </>
  );
}

export default function PolicyPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-bold tracking-tight">운영방침</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-6 w-64 animate-pulse rounded-md bg-muted" />
            <div className="h-12 animate-pulse rounded-xl bg-muted" />
            <div className="h-96 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <PolicyContent />
      </Suspense>
    </main>
  );
}
