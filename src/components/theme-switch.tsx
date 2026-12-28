"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const options = [
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
  { value: "system", label: "자동" },
];

export function ThemeSwitch({ className = "w-full" }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 서버 화면과 브라우저 화면이 어긋나지 않도록, 준비되기 전에는 빈 칸만 보여줌
  if (!mounted) {
    return <div className={"h-9 " + className} aria-hidden />;
  }

  return (
    <div
      className={"flex rounded-xl bg-muted p-0.5 " + className}
      role="group"
      aria-label="화면 테마 선택"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setTheme(option.value)}
          aria-pressed={theme === option.value}
          className={
            "flex-1 rounded-[10px] px-2 py-1.5 text-sm transition-colors " +
            (theme === option.value
              ? "bg-card font-medium text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground")
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
