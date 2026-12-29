"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon, btnPrimary, btnSecondary } from "@/components/ui";

// 등록 직후에 한 번 보여 주는 "다음에 할 일" 안내. 닫으면 사라집니다.
export function NextStepNote({
  title,
  children,
  links = [],
}: {
  title: string;
  children: ReactNode;
  links?: { href: string; label: string }[];
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div
      role="status"
      className="surface flex flex-col gap-3 border-l-4 border-point p-4 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="checkCircle" size={16} className="text-point-text" />
          {title}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {children}
        </p>
        {links.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {links.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                className={i === 0 ? btnPrimary : btnSecondary}
              >
                {l.label}
              </Link>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="shrink-0 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        닫기
      </button>
    </div>
  );
}
