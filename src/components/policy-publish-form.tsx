"use client";

import { useActionState, useState } from "react";
import { publishPolicyAction } from "@/app/admin/policy/actions";
import { btnPrimary } from "@/components/ui";

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

export function PolicyPublishForm({
  initialTitle,
  initialBody,
  initialItems,
}: {
  initialTitle: string;
  initialBody: string;
  initialItems: string;
}) {
  const [state, formAction, pending] = useActionState(publishPolicyAction, {});
  const [version, setVersion] = useState("");
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [items, setItems] = useState(initialItems);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <form action={formAction} className="surface flex flex-col gap-4 p-5">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">새 버전 이름 (예: v0.2)</span>
        <input
          name="version"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">제목</span>
        <input
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">본문 (운영방침 전문)</span>
        <textarea
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={14}
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">
          동의 항목 (한 줄에 하나, &quot;코드: 문구&quot; 형식)
        </span>
        <textarea
          name="items"
          value={items}
          onChange={(e) => setItems(e.target.value)}
          rows={6}
          className={inputCls}
        />
      </label>

      <label className="flex cursor-pointer gap-3 rounded-xl bg-orange-100 p-4 text-sm text-orange-900 dark:bg-orange-400/15 dark:text-orange-100">
        <input
          type="checkbox"
          name="confirm"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0"
        />
        <span>
          게시하면 어드민을 포함한 모든 멤버가 다시 동의해야 사이트를 쓸 수
          있고, 한 번 게시한 버전은 고치거나 지울 수 없다는 점을 확인했습니다.
        </span>
      </label>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !confirmed || !version.trim()}
        className={btnPrimary + " w-fit disabled:opacity-50"}
      >
        {pending ? "게시 중..." : "새 버전 게시"}
      </button>
    </form>
  );
}
