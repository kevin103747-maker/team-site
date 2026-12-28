"use client";

import { useActionState } from "react";
import { acceptConsentsAction } from "@/app/consent/actions";
import { btnPrimary } from "@/components/ui";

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
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="version" value={version} />
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {title}
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">
          {version}
        </span>
      </p>

      {items.map((item) => (
        <label
          key={item.type}
          className="flex cursor-pointer gap-3 rounded-2xl bg-card p-4 text-sm leading-relaxed ring-1 ring-border transition-colors hover:ring-foreground/30 has-[:checked]:bg-point/10 has-[:checked]:ring-point"
        >
          <input
            type="checkbox"
            name="types"
            value={item.type}
            required
            className="mt-0.5 h-5 w-5 shrink-0 accent-point"
          />
          <span>{item.text}</span>
        </label>
      ))}

      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300"
        >
          {state.error}
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className={btnPrimary + " disabled:opacity-50"}
        >
          {pending ? "저장 중..." : "동의하고 계속"}
        </button>
      </div>
    </form>
  );
}
