"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";

// 한 줄로 접혀 있다가, 누르면 그 줄만 펼쳐지는 입력 항목입니다.
// 접혀 있어도 안의 입력칸은 폼과 함께 전송됩니다.
export function FieldRow({
  title,
  hint,
  emptyText,
  initialSummary,
  readSummary,
  defaultOpen,
  children,
}: {
  title: string;
  hint?: string;
  emptyText: string;
  initialSummary: string;
  readSummary: (fd: FormData) => string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [summary, setSummary] = useState(initialSummary);

  function refresh() {
    const form = ref.current?.closest("form");
    if (form) setSummary(readSummary(new FormData(form)));
  }

  return (
    <details
      ref={ref}
      open={defaultOpen}
      onChange={refresh}
      // 안쪽 버튼(추가·지우기)을 누른 직후에도 요약을 다시 읽습니다
      onClick={() => setTimeout(refresh, 0)}
      className="group border-b border-border/70 last:border-b-0"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
        <span className="w-36 shrink-0 text-sm font-medium">{title}</span>
        <span
          className={
            "min-w-0 flex-1 truncate text-sm " +
            (summary ? "text-foreground" : "text-muted-foreground")
          }
        >
          {summary || emptyText}
        </span>
        <Icon
          name="plus"
          size={16}
          className="shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
        />
      </summary>
      <div className="px-5 pb-5 pt-1">
        {hint && <p className="mb-2 text-xs text-muted-foreground">{hint}</p>}
        {children}
      </div>
    </details>
  );
}
