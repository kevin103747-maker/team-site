import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { ActionForm } from "@/components/action-form";
import { DeleteOptionForm } from "@/components/delete-option-form";
import { addConfigAction, updateConfigAction } from "./actions";

type Option = {
  id: number;
  category: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  is_system: boolean;
};

const tabs = [
  {
    key: "song_role",
    label: "참여 역할",
    desc: "곡에서 맡는 역할입니다. 곡을 등록할 때 '구하는 역할'로도 같이 쓰입니다.",
  },
  {
    key: "song_status",
    label: "곡 상태",
    desc: "곡 목록의 상태 필터와 곡 상세 화면에 표시됩니다.",
  },
  {
    key: "song_genre",
    label: "장르",
    desc: "곡 목록의 장르 필터와 곡 정보에 쓰입니다. 곡마다 최대 5개까지 고를 수 있습니다.",
  },
  {
    key: "sample_type",
    label: "샘플 종류",
    desc: "샘플 기록의 소재 종류입니다.",
  },
  {
    key: "license_type",
    label: "라이선스 유형",
    desc: "샘플 기록의 라이선스 유형입니다.",
  },
  {
    key: "sample_usage",
    label: "샘플 사용 방식",
    desc: "샘플 기록의 사용 방식(원본, 편집, 크게 가공 등)입니다.",
  },
] as const;
type TabKey = (typeof tabs)[number]["key"];

const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50";
const inputCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

async function SettingsPanel({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAccess("owner");
  const sp = await searchParams;
  const current = tabs.find((t) => t.key === sp.tab) ?? tabs[0];

  const supabase = await createClient();
  const { data } = await supabase
    .from("config_options")
    .select("id, category, label, sort_order, is_active, is_system")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  const options = (data ?? []) as Option[];
  const countOf = (key: TabKey) =>
    options.filter((o) => o.category === key).length;
  const rows = options.filter((o) => o.category === current.key);

  return (
    <>
      <nav
        className="flex gap-1 overflow-x-auto border-b border-border"
        aria-label="목록 종류"
      >
        {tabs.map((t) => {
          const on = t.key === current.key;
          return (
            <Link
              key={t.key}
              href={`/admin/settings?tab=${t.key}`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={
                "-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors " +
                (on
                  ? "border-accent font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground")
              }
            >
              {t.label}
              <span className="ml-1.5 text-xs text-muted-foreground">
                {countOf(t.key)}
              </span>
            </Link>
          );
        })}
      </nav>

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{current.label}</h2>
          <p className="text-sm text-muted-foreground">{current.desc}</p>
        </div>

        {current.key === "sample_type" && (
          <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
            AI 소재에 도구명을 필수로 받는 설정은 DB에 따로 붙어 있습니다. 확인한
            0004 SQL 기준으로는 이름에 &quot;AI&quot;가 들어 있던 기존 항목에만
            적용되어 있고, 새로 추가한 항목에는 자동으로 적용되지 않습니다.
          </p>
        )}

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            등록된 항목이 없습니다. 아래에서 추가해 주세요.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((o) => (
              <li
                key={o.id}
                className={
                  "flex flex-col gap-2 py-3 first:pt-0 last:pb-0 " +
                  (o.is_active ? "" : "opacity-70")
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  {o.is_system && (
                    <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">
                      기본
                    </span>
                  )}
                  {!o.is_active && (
                    <span className="rounded border border-dashed border-foreground/50 px-2 py-0.5 text-xs">
                      비활성
                    </span>
                  )}
                </div>

                <ActionForm
                  action={updateConfigAction}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="id" value={String(o.id)} />
                  <input
                    name="label"
                    defaultValue={o.label}
                    required
                    aria-label="항목 이름"
                    className={inputCls + " w-56"}
                  />
                  <label className="flex items-center gap-1 text-xs text-muted-foreground">
                    순서
                    <input
                      name="sort"
                      type="number"
                      defaultValue={o.sort_order}
                      className={inputCls + " w-20"}
                    />
                  </label>
                  <label className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={o.is_active}
                    />
                    사용
                  </label>
                  <button type="submit" className={subtleBtn}>
                    저장
                  </button>
                </ActionForm>

                {o.is_system ? (
                  <p className="text-xs text-muted-foreground">
                    기본 항목은 이름 변경과 비활성화만 가능합니다.
                  </p>
                ) : (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                      삭제
                    </summary>
                    <div className="mt-2 flex flex-col gap-1">
                      <p className="text-xs text-muted-foreground">
                        한 번도 쓰이지 않은 항목만 삭제됩니다. 이미 쓰였다면
                        비활성화해 주세요.
                      </p>
                      <DeleteOptionForm id={String(o.id)} label={o.label} />
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-sm font-medium">새 항목 추가</h3>
          <ActionForm
            action={addConfigAction}
            className="flex flex-wrap items-center gap-2"
          >
            <input type="hidden" name="category" value={current.key} />
            <input
              name="label"
              placeholder="새 항목 이름"
              required
              className={inputCls + " w-56"}
            />
            <button type="submit" className={subtleBtn}>
              추가
            </button>
          </ActionForm>
          <p className="text-xs text-muted-foreground">
            추가한 항목은 목록 맨 뒤에 들어갑니다. 순서는 추가 후에 바꿀 수
            있습니다.
          </p>
        </div>
      </section>

      <p className="text-xs text-muted-foreground">
        이름 변경과 비활성화는 언제든 할 수 있고, 모든 변경은 활동 로그에
        남습니다. 이름을 바꾸면 과거 기록에도 새 이름으로 표시됩니다.
      </p>
    </>
  );
}

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-bold tracking-tight">목록·설정 관리</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-10 animate-pulse rounded-md bg-muted" />
            <div className="h-64 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <SettingsPanel searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
