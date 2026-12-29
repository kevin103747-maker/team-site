"use client";

import { useEffect, useRef, useState } from "react";
import { FieldRow } from "@/components/field-row";

type Option = {
  id: number;
  label: string;
  is_active: boolean;
  sort_order: number;
  category: string;
  requires_tool: boolean;
};

type Defaults = {
  source_name: string;
  sample_type_id: number;
  provider: string | null;
  license_type_id: number;
  terms_url: string | null;
  license_checked_on: string | null;
  proof_location: string | null;
  ai_tool: string | null;
  used_at: string | null;
  usage_id: number;
  song_version: string | null;
  note: string | null;
};

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const hintCls = "text-xs font-normal text-muted-foreground";
const smallLabel = "flex flex-col gap-1 text-sm";
const smallLabelText = "text-xs font-medium text-muted-foreground";

function flat(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

// 눌러서 하나만 고르는 칩 (필수 선택)
function Chips({
  name,
  label,
  hint,
  options,
  defaultValue,
  onPick,
}: {
  name: string;
  label: string;
  hint?: string;
  options: Option[];
  defaultValue: string;
  onPick?: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="font-medium">
        {label} {hint && <span className={hintCls}>{hint}</span>}
      </span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.id} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={String(o.id)}
              required
              defaultChecked={defaultValue === String(o.id)}
              onChange={() => onPick?.(String(o.id))}
              className="peer sr-only"
            />
            <span className="inline-block rounded-full border border-border bg-background px-3.5 py-1.5 text-sm text-muted-foreground transition hover:border-foreground/40 hover:text-foreground peer-checked:border-point peer-checked:bg-point/20 peer-checked:font-medium peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function SampleFields({
  options,
  d,
}: {
  options: Option[];
  d?: Defaults;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const initialType = d ? String(d.sample_type_id) : "";
  const [typeId, setTypeId] = useState(initialType);

  // 저장 뒤 폼이 비워질 때, 고른 소재 종류 표시도 같이 처음으로 돌립니다.
  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const onReset = () => setTypeId(initialType);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initialType]);

  const pick = (cat: string, current?: number) =>
    options.filter(
      (o) => o.category === cat && (o.is_active || o.id === current)
    );
  const types = pick("sample_type", d?.sample_type_id);
  const licenses = pick("license_type", d?.license_type_id);
  const usages = pick("sample_usage", d?.usage_id);

  const requiresTool =
    types.find((o) => String(o.id) === typeId)?.requires_tool === true;
  const showTool = requiresTool || !!d?.ai_tool;

  // 줄 요약 (처음 값)
  const initProvider = flat(d?.provider ?? "");
  const initProof = [
    d?.terms_url ? "약관 링크" : "",
    d?.license_checked_on ? `확인일 ${d.license_checked_on}` : "",
    d?.proof_location ? "근거 자료 위치" : "",
  ]
    .filter(Boolean)
    .join(", ");
  const initWhere = [flat(d?.used_at ?? ""), flat(d?.song_version ?? "")]
    .filter(Boolean)
    .join(", ");
  const initNote = flat(d?.note ?? "");

  return (
    <div ref={rootRef} className="flex flex-col gap-5">
      <p className={hintCls}>
        꼭 적을 것은 소스 이름과 고르기 3개예요. 나머지는 아는 만큼만 적어도
        돼요.
      </p>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        <span>
          소스 이름 <span className={hintCls}>팩 이름이나 파일명</span>
        </span>
        <input
          name="source_name"
          required
          maxLength={200}
          placeholder="예: Splice - Dusty Keys 03"
          defaultValue={d?.source_name ?? ""}
          className={inputCls + " py-2.5"}
        />
      </label>

      <Chips
        name="sample_type_id"
        label="소재 종류"
        hint="하나 고르기"
        options={types}
        defaultValue={initialType}
        onPick={setTypeId}
      />

      <label
        className={
          showTool
            ? "flex flex-col gap-1.5 text-sm font-medium"
            : "hidden"
        }
      >
        <span>
          AI 도구 이름{" "}
          <span className={hintCls}>
            {requiresTool
              ? "이 소재 종류는 꼭 적어야 해요"
              : "적어 둔 도구가 있어요"}
          </span>
        </span>
        <input
          name="ai_tool"
          required={requiresTool}
          maxLength={200}
          placeholder="예: 사용한 AI 서비스 이름"
          defaultValue={d?.ai_tool ?? ""}
          className={inputCls}
        />
      </label>

      <Chips
        name="license_type_id"
        label="라이선스 유형"
        hint="하나 고르기"
        options={licenses}
        defaultValue={d ? String(d.license_type_id) : ""}
      />

      <Chips
        name="usage_id"
        label="사용 방식"
        hint="하나 고르기"
        options={usages}
        defaultValue={d ? String(d.usage_id) : ""}
      />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">
          더 남기기 <span className={hintCls}>선택 · 적고 싶은 줄만 눌러요</span>
        </span>
        <div className="overflow-hidden rounded-xl border border-border/70 bg-background">
          <FieldRow
            title="출처"
            hint="팩을 만든 회사나 사람"
            emptyText="없음"
            initialSummary={initProvider}
            readSummary={(fd) => flat(String(fd.get("provider") ?? ""))}
          >
            <input
              name="provider"
              aria-label="제공처·제작자"
              maxLength={200}
              defaultValue={d?.provider ?? ""}
              className={inputCls}
            />
          </FieldRow>

          <FieldRow
            title="라이선스 근거"
            hint="약관 링크, 약관을 확인한 날, 영수증·약관 PDF를 둔 곳"
            emptyText="없음"
            initialSummary={initProof}
            readSummary={(fd) =>
              [
                String(fd.get("terms_url") ?? "").trim() ? "약관 링크" : "",
                String(fd.get("checked_on") ?? "")
                  ? `확인일 ${String(fd.get("checked_on"))}`
                  : "",
                String(fd.get("proof") ?? "").trim() ? "근거 자료 위치" : "",
              ]
                .filter(Boolean)
                .join(", ")
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={smallLabel + " sm:col-span-2"}>
                <span className={smallLabelText}>
                  약관 링크 (http:// 또는 https://)
                </span>
                <input
                  name="terms_url"
                  maxLength={500}
                  defaultValue={d?.terms_url ?? ""}
                  className={inputCls}
                />
              </label>
              <label className={smallLabel}>
                <span className={smallLabelText}>약관 확인일</span>
                <input
                  name="checked_on"
                  type="date"
                  defaultValue={d?.license_checked_on ?? ""}
                  className={inputCls}
                />
              </label>
              <label className={smallLabel}>
                <span className={smallLabelText}>근거 자료 위치</span>
                <input
                  name="proof"
                  maxLength={500}
                  placeholder="영수증·약관 PDF를 둔 곳"
                  defaultValue={d?.proof_location ?? ""}
                  className={inputCls}
                />
              </label>
            </div>
          </FieldRow>

          <FieldRow
            title="사용 위치·버전"
            emptyText="없음"
            initialSummary={initWhere}
            readSummary={(fd) =>
              [
                flat(String(fd.get("used_at") ?? "")),
                flat(String(fd.get("song_version") ?? "")),
              ]
                .filter(Boolean)
                .join(", ")
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={smallLabel}>
                <span className={smallLabelText}>사용 위치 (트랙·구간)</span>
                <input
                  name="used_at"
                  maxLength={300}
                  defaultValue={d?.used_at ?? ""}
                  className={inputCls}
                />
              </label>
              <label className={smallLabel}>
                <span className={smallLabelText}>반영 버전 (예: v02)</span>
                <input
                  name="song_version"
                  maxLength={200}
                  defaultValue={d?.song_version ?? ""}
                  className={inputCls}
                />
              </label>
            </div>
          </FieldRow>

          <FieldRow
            title="메모"
            emptyText="없음"
            initialSummary={initNote}
            readSummary={(fd) => flat(String(fd.get("note") ?? ""))}
          >
            <textarea
              name="note"
              aria-label="메모"
              rows={3}
              maxLength={1000}
              defaultValue={d?.note ?? ""}
              className={inputCls}
            />
          </FieldRow>
        </div>
      </div>
    </div>
  );
}
