"use client";

import { useState } from "react";

const btn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground";

export function CopyButton({
  text,
  label = "제출 정보 복사",
}: {
  text: string;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("fail");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button type="button" onClick={copy} className={btn}>
      {state === "done"
        ? "복사했습니다"
        : state === "fail"
          ? "복사하지 못했습니다"
          : label}
    </button>
  );
}
