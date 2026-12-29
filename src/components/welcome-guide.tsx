"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

// 이 브라우저에서 "닫기"를 눌렀는지만 기억합니다. 서버에는 보내지 않습니다.
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

const steps = [
  { href: "/policy", text: "운영방침을 한 번 읽어 봐요" },
  { href: "/leads", text: "들어온 리드를 둘러봐요" },
  { href: "/songs", text: "참여할 곡을 찾거나, 새 곡을 시작해요" },
];

export function WelcomeGuide({ userId }: { userId: string }) {
  const key = `welcome-closed:${userId}`;

  // 서버에서 그릴 때와 저장 공간을 못 쓰는 브라우저에서는 "닫힘"으로 봅니다.
  const closed = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key) === "1";
      } catch {
        return true;
      }
    },
    () => true
  );

  if (closed) return null;

  function close() {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // 저장이 막힌 브라우저에서는 안내를 보여 주지 않습니다.
    }
    listeners.forEach((l) => l());
  }

  return (
    <section className="mt-6 rounded-2xl bg-muted/60 px-6 py-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold">
            처음이시면 이 순서로 보시면 돼요
          </h2>
          <ol className="mt-3 flex flex-col gap-2 text-sm">
            {steps.map((s, i) => (
              <li key={s.href} className="flex items-center gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-foreground/10 text-[11px] font-semibold tabular-nums">
                  {i + 1}
                </span>
                <Link
                  href={s.href}
                  className="underline-offset-4 hover:underline"
                >
                  {s.text}
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <button
          type="button"
          onClick={close}
          className="shrink-0 text-sm text-muted-foreground hover:text-foreground"
        >
          닫기
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        닫으면 이 브라우저에서는 다시 보이지 않아요.
      </p>
    </section>
  );
}
