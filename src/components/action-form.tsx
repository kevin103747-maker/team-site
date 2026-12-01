"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction}>
      <fieldset
        disabled={pending}
        className={"min-w-0 border-0 p-0 " + (className ?? "")}
      >
        {children}
      </fieldset>
      {state.error && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
