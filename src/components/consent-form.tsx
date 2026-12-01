"use client";

import { useActionState } from "react";
import { acceptConsentsAction } from "@/app/consent/actions";

type Item = { type: string; text: string };

export function ConsentForm({
  version,
  title,
  items,
}: {
  version: string;
  title: string;
  items: Item[];
}) {
  const [state, formAction, pending] = useActionState(acceptConsentsAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="version" value={version} />
      <p className="text-sm text-muted-foreground">
        {title} · {version}
      </p>

      {items.map((item) => (
        <label
          key={item.type}
          className="flex gap-3 rounded-md border border-border p-4 text-sm leading-relaxed"
        >
          <input
            type="checkbox"
            name="types"
            value={item.type}
            required
            className="mt-1 h-4 w-4 shrink-0"
          />
          <span>{item.text}</span>
        </label>
      ))}

      {state.error && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-fit rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground disabled:opacity-50"
      >
        {pending ? "저장 중..." : "동의하고 계속"}
      </button>
    </form>
  );
}
