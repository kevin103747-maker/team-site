import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionInfo } from "@/lib/auth/session";
import { Markdown, slugify } from "@/components/markdown";
import { Icon } from "@/components/ui";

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
    return (
      <div className="surface flex items-center gap-4 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
          <Icon name="file" size={20} />
        </span>
        <p className="text-sm text-muted-foreground">
          등록된 운영방침이 없습니다.
        </p>
      </div>
    );
  }

  const body: string = policy.body ?? "";
  const headings = body
    .split("\n")
    .filter((line: string) => /^##\s+/.test(line))
    .map((line: string) => line.replace(/^##\s+/, "").trim());

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">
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

      {/* 좁은 화면: 접이식 목차 */}
      {headings.length > 0 && (
        <details className="surface p-4 lg:hidden">
          <summary className="cursor-pointer text-sm font-semibold">
            목차 ({headings.length}개 조항)
          </summary>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm">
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

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* 넓은 화면: 왼쪽에 고정되는 목차 */}
        {headings.length > 0 && (
          <aside className="hidden lg:block">
            <nav
              aria-label="운영방침 목차"
              className="sticky top-20 flex max-h-[calc(100vh-7rem)] flex-col gap-1 overflow-y-auto"
            >
              <p className="px-3 pb-1 text-xs font-semibold text-muted-foreground">
                목차
              </p>
              {headings.map((h: string) => (
                <a
                  key={h}
                  href={`#${slugify(h)}`}
                  className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {h}
                </a>
              ))}
            </nav>
          </aside>
        )}

        {body ? (
          <article className="surface min-w-0 p-6 sm:p-8">
            <Markdown>{body}</Markdown>
          </article>
        ) : (
          <p className="text-muted-foreground">
            본문이 아직 등록되지 않았습니다.
          </p>
        )}
      </div>
    </>
  );
}

export default function PolicyPage() {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-5xl px-6 pb-7 pt-7">
          <h1 className="text-2xl font-bold tracking-tight">운영방침</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            함께 작업할 때 지키기로 한 내용입니다. 필요할 때 다시 찾아보세요.
          </p>
        </div>
      </section>
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-6 py-8">
        <Suspense
          fallback={
            <div className="flex flex-col gap-4">
              <div className="h-6 w-64 animate-pulse rounded-md bg-muted" />
              <div className="h-96 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          <PolicyContent />
        </Suspense>
      </div>
    </main>
  );
}
