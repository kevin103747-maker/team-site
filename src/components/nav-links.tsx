"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/* 현재 메뉴 표시 방식: "underline"(밑줄) 또는 "pill"(알약). 이 값만 바꾸면 됩니다 */
const STYLE: "underline" | "pill" = "underline";

const links = [
  { href: "/", label: "홈" },
  { href: "/songs", label: "곡 목록" },
  { href: "/leads", label: "리드" },
  { href: "/policy", label: "운영방침" },
  { href: "/guide", label: "가이드" },
];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav className="flex h-14 items-center gap-1" aria-label="주 메뉴">
      {links.map((link) => {
        const active =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);

        const cls =
          STYLE === "underline"
            ? "relative flex h-14 items-center px-3 text-sm " +
              (active
                ? "font-semibold text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-point"
                : "text-muted-foreground hover:text-foreground")
            : "rounded-full px-3.5 py-1.5 text-sm " +
              (active
                ? "bg-foreground/10 font-semibold text-foreground"
                : "text-muted-foreground hover:text-foreground");

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cls}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
