"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { deleteLeadAction } from "@/app/leads/[id]/actions";

export function DeleteLeadForm({ id, title }: { id: number; title: string }) {
  const [typed, setTyped] = useState("");

  return (
    <ActionForm
      action={deleteLeadAction}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="lead_id" value={String(id)} />
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder="삭제하려면 리드 제목을 그대로 입력"
        className="w-72 max-w-full rounded-xl border border-border bg-background px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={typed !== title}
        className="rounded-xl border border-red-600/40 px-3.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-400/10"
      >
        리드 삭제
      </button>
    </ActionForm>
  );
}
