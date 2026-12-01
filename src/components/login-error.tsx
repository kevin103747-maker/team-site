"use client";

import { useSearchParams } from "next/navigation";

export function LoginError() {
  const error = useSearchParams().get("error");

  if (!error) return null;

  return (
    <p className="text-sm text-red-600 dark:text-red-400">
      로그인에 실패했습니다. 다시 시도해 주세요.
    </p>
  );
}
