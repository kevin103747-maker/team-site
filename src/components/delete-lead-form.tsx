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
        className="w-72 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={typed !== title}
        className="rounded-md border border-border px-3 py-1.5 text-sm text-red-600 disabled:opacity-40 dark:text-red-400"
      >
        리드 삭제
      </button>
    </ActionForm>
  );
}
