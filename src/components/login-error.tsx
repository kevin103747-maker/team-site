"use client";

import { useSearchParams } from "next/navigation";

export function LoginError() {
  const error = useSearchParams().get("error");

  if (!error) return null;

  return (
    <p
      role="alert"
      className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300"
    >
      로그인에 실패했습니다. 다시 시도해 주세요.
    </p>
  );
}
