"use client";

import { useEffect, useRef, useState } from "react";

type Defaults = { category: string; title: string; body: string };

// 서버 쪽(agreement-section.tsx)의 분류 목록과 같은 값입니다. 둘 중 하나를 바꾸면 다른 쪽도 맞춰 주세요.
const categories: { value: string; label: string }[] = [
  { value: "share", label: "지분·저작권 배분" },
  { value: "cost", label: "비용" },
  { value: "credit", label: "크레딧 표기" },
  { value: "pitch", label: "피칭 동의" },
  { value: "other", label: "기타" },
];

// 분류를 고르면 채워지는 예시입니다. ○○ 와 (이름) 은 직접 바꿔야 하는 빈칸입니다.
const templates: Record<string, { title: string; body: string }> = {
  share: {
    title: "지분·저작권 배분",
    body: [
      "[역할별 지분]",
      "작곡 - (이름) ○○%, (이름) ○○%",
      "작사 - (이름) ○○%, (이름) ○○%",
      "편곡 - (이름) ○○%, (이름) ○○%",
      "",
      "[정한 기준]",
      "○○ (예: 역할별 비율, 아티스트 몫 등 어떻게 정했는지)",
      "",
      "[그 외 정해 둔 것]",
      "○○",
    ].join("\n"),
  },
  cost: {
    title: "비용 분담",
    body: [
      "[비용 항목]",
      "- 무엇에 쓰는 비용인지: ○○",
      "- 금액: ○○",
      "- 먼저 부담하는 사람: ○○",
      "",
      "[정산 방식]",
      "○○ (예: 수익에서 먼저 제하기, 참여자가 나눠 부담하기 등)",
    ].join("\n"),
  },
  credit: {
    title: "크레딧 표기",
    body: [
      "[표기 이름과 역할]",
      "- ○○ (활동명) : ○○ (역할)",
      "- ○○ (활동명) : ○○ (역할)",
      "",
      "[표기 위치·순서]",
      "○○",
    ].join("\n"),
  },
  pitch: {
    title: "피칭 진행 동의",
    body: [
      "[피칭 진행]",
      "- 제출할 곳: ○○",
      "- 제출 방식: ○○ (예: 리드, 공모전, 개인 인맥)",
      "- 진행하는 사람: ○○",
      "- 제출 마감: ○○",
      "- 제출할 버전: ○○",
    ].join("\n"),
  },
  other: { title: "", body: "" },
};

// 이 글자들이 내용에 남아 있으면 아직 안 채운 예시로 보고 저장을 막습니다.
const MARKS = ["○○", "(이름)"];
const MARK_MSG =
  "예시 문장의 ○○, (이름) 부분을 실제 내용으로 바꿔 주세요. 안 쓰는 줄은 지워도 돼요.";

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const hintCls = "text-xs font-normal text-muted-foreground";

export function AgreementFields({ d }: { d?: Defaults }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const lastTitle = useRef("");
  const lastBody = useRef("");
  const [hasMark, setHasMark] = useState(false);
  const [cat, setCat] = useState(d?.category ?? "");

  // 빈칸이 남아 있으면 저장을 막고, 안내 문구를 띄웁니다.
  function sync() {
    const el = bodyRef.current;
    if (!el) return;
    const has = MARKS.some((m) => el.value.includes(m));
    el.setCustomValidity(has ? MARK_MSG : "");
    setHasMark(has);
  }

  // 저장 뒤 폼이 비워질 때 상태도 같이 처음으로 돌립니다.
  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const initial = d?.category ?? "";
    const onReset = () => {
      bodyRef.current?.setCustomValidity("");
      lastTitle.current = "";
      lastBody.current = "";
      setHasMark(false);
      setCat(initial);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [d?.category]);

  function pick(value: string) {
    setCat(value);
    const t = templates[value];
    const title = titleRef.current;
    const body = bodyRef.current;
    if (!t || !title || !body) return;

    // 직접 쓴 글은 덮어쓰지 않고, 비어 있거나 예시 그대로일 때만 바꿉니다.
    if (title.value === "" || title.value === lastTitle.current) {
      title.value = t.title;
      lastTitle.current = t.title;
    }
    if (body.value === "" || body.value === lastBody.current) {
      body.value = t.body;
      lastBody.current = t.body;
    }
    sync();
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          분류 *{" "}
          <span className={hintCls}>
            고르면 예시 문장이 채워져요 (고쳐서 쓰면 돼요)
          </span>
        </span>
        <div role="radiogroup" aria-label="분류" className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <label key={c.value} className="cursor-pointer">
              <input
                type="radio"
                name="category"
                value={c.value}
                required
                defaultChecked={d?.category === c.value}
                onChange={() => pick(c.value)}
                className="peer sr-only"
              />
              <span className="inline-block rounded-full border border-border bg-background px-3.5 py-1.5 text-sm text-muted-foreground transition hover:border-foreground/40 hover:text-foreground peer-checked:border-point peer-checked:bg-point/20 peer-checked:font-medium peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                {c.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          제목 *
        </span>
        <input
          ref={titleRef}
          name="title"
          required
          maxLength={200}
          placeholder="예: 수익 배분 비율"
          defaultValue={d?.title ?? ""}
          className={inputCls}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          합의 내용 *
        </span>
        <textarea
          ref={bodyRef}
          name="body"
          required
          rows={8}
          maxLength={5000}
          placeholder="정한 내용을 적어 주세요"
          defaultValue={d?.body ?? ""}
          onInput={sync}
          className={inputCls}
        />
      </label>

      {hasMark && (
        <div className="flex flex-col gap-1 rounded-xl bg-orange-100 px-4 py-3 text-xs leading-relaxed text-orange-900 dark:bg-orange-400/15 dark:text-orange-100">
          <p>
            예시 문장이 채워져 있어요. ○○, (이름) 부분을 실제 내용으로 바꿔
            주세요. 안 쓰는 줄은 지워도 돼요. 기록은 한 번 남기면 고칠 수 없고,
            새 버전으로만 바꿀 수 있어요.
          </p>
          {cat === "share" && (
            <p className="font-medium">
              예: 작곡 - 민수 60%, 지아 40% 처럼 한 줄에 여러 명을 적어요.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
