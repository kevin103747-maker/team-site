import { Suspense } from "react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth/session";
import { Icon } from "@/components/ui";
import { guideSections } from "@/lib/guide-content";

async function GuideContent() {
  await requireAccess("member");

  return (
    <>
      {/* 좁은 화면: 접이식 목차 */}
      <details className="surface p-4 lg:hidden">
        <summary className="cursor-pointer text-sm font-semibold">
          무엇을 하고 싶으세요?
        </summary>
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {guideSections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="text-muted-foreground hover:text-foreground"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* 넓은 화면: 왼쪽에 고정되는 목차 */}
        <aside className="hidden lg:block">
          <nav
            aria-label="가이드 목차"
            className="sticky top-20 flex max-h-[calc(100vh-7rem)] flex-col gap-1 overflow-y-auto"
          >
            <p className="px-3 pb-1 text-xs font-semibold text-muted-foreground">
              무엇을 하고 싶으세요?
            </p>
            {guideSections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {s.title}
              </a>
            ))}
          </nav>
        </aside>

        <article className="surface min-w-0 divide-y divide-border">
          {guideSections.map((s) => {
            const numbered = s.numbered !== false;
            const List = numbered ? "ol" : "ul";
            return (
              <section
                key={s.id}
                id={s.id}
                className="scroll-mt-20 p-6 sm:p-8"
              >
                <h2 className="text-lg font-bold tracking-tight">{s.title}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {s.summary}
                </p>

                <List className="mt-5 flex flex-col gap-3">
                  {s.steps.map((text, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm leading-relaxed"
                    >
                      {numbered ? (
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">
                          {i + 1}
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/40"
                        />
                      )}
                      <span className="min-w-0">{text}</span>
                    </li>
                  ))}
                </List>

                {s.tips && s.tips.length > 0 && (
                  <div className="mt-5 rounded-xl bg-muted p-4">
                    <p className="text-xs font-semibold">알아 두면 좋아요</p>
                    <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed">
                      {s.tips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {s.link && (
                  <Link
                    href={s.link.href}
                    className="group mt-5 inline-flex items-center gap-1 text-sm font-medium text-foreground hover:underline"
                  >
                    {s.link.label}
                    <Icon
                      name="arrow"
                      size={14}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </Link>
                )}
              </section>
            );
          })}
        </article>
      </div>
    </>
  );
}

export default function GuidePage() {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-5xl px-6 pb-7 pt-7">
          <h1 className="text-2xl font-bold tracking-tight">이용 가이드</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            쓰다가 헷갈리면 여기서 찾아보세요. 하고 싶은 일을 고르면 순서대로
            알려 드려요.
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
          <GuideContent />
        </Suspense>
      </div>
    </main>
  );
}
