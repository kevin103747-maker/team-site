"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const tabs = [
  { href: "/admin/members", label: "멤버" },
  { href: "/admin/settings", label: "목록·설정" },
  { href: "/admin/policy", label: "운영방침 게시" },
  { href: "/admin/export", label: "내보내기" },
  { href: "/admin/deleted-songs", label: "삭제된 곡" },
];

export function AdminShell({
  title,
  desc,
  children,
}: {
  title: string;
  desc: string;
  children: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-4xl px-6 pt-7">
          <p className="text-xs font-medium text-muted-foreground">관리</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{desc}</p>
          <nav
            aria-label="관리 메뉴"
            className="mt-5 flex gap-1 overflow-x-auto border-b border-foreground/10"
          >
            {tabs.map((t) => {
              const on = pathname.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={on ? "page" : undefined}
                  className={
                    "-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors " +
                    (on
                      ? "border-foreground font-semibold text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground")
                  }
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
        {children}
      </div>
    </main>
  );
}
