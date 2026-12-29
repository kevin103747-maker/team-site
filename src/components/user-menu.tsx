"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ThemeSwitch } from "@/components/theme-switch";
import { clearAllDrafts } from "@/lib/draft";

type MenuItem = { href: string; label: string };

export function UserMenu({
  name,
  role,
  adminItems,
}: {
  name: string;
  role: string;
  adminItems: MenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onMouseDown(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  async function handleLogout() {
    clearAllDrafts();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const initial = Array.from(name)[0] ?? "?";
  const itemClass =
    "block rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted";

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-muted sm:pr-3"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
          {initial}
        </span>
        <span className="hidden max-w-32 truncate text-sm sm:inline">
          {name}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-card p-2 shadow-lg"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="text-xs text-muted-foreground">{role}</p>
          </div>

          <div className="my-1 border-t border-border" />

          <Link
            href="/policy"
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            운영방침 보기
          </Link>

          {adminItems.length > 0 && (
            <>
              <div className="my-1 border-t border-border" />
              <p className="px-3 pb-1 pt-2 text-xs text-muted-foreground">
                관리
              </p>
              {adminItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={itemClass}
                >
                  {item.label}
                </Link>
              ))}
            </>
          )}

          <div className="my-1 border-t border-border" />

          <div className="px-1 py-1">
            <ThemeSwitch />
          </div>

          <div className="my-1 border-t border-border" />

          <button
            type="button"
            onClick={handleLogout}
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}
