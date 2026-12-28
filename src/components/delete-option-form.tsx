"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { deleteConfigAction } from "@/app/admin/settings/actions";

export function DeleteOptionForm({ id, label }: { id: string; label: string }) {
  const [typed, setTyped] = useState("");

  return (
    <ActionForm
      action={deleteConfigAction}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={`삭제하려면 "${label}" 입력`}
        className="w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={typed !== label}
        className="inline-flex items-center rounded-lg border border-red-500/40 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-40 dark:text-red-400"
      >
        삭제
      </button>
    </ActionForm>
  );
}
