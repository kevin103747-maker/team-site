import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { ActionForm } from "@/components/action-form";
import { DeleteOptionForm } from "@/components/delete-option-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { addConfigAction, updateConfigAction } from "./actions";

type Option = {
  id: number;
  category: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  is_system: boolean;
};

const categoryTitle: Record<string, string> = {
  song_role: "참여 역할 (구하는 역할에도 같이 쓰입니다)",
  song_status: "곡 상태",
  song_genre: "장르",
  sample_type: "샘플 종류",
  license_type: "라이선스 유형",
  sample_usage: "샘플 사용 방식",
};

const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50";
const inputCls =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

async function SettingsPanel() {
  await requireAccess("owner");
  const supabase = await createClient();

  const { data } = await supabase
    .from("config_options")
    .select("id, category, label, sort_order, is_active, is_system")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  const options = (data ?? []) as Option[];
  const categories = Object.keys(categoryTitle);

  return (
    <>
      <p className="text-sm text-muted-foreground">
        이름 변경과 비활성화는 언제든 할 수 있습니다. 삭제는 한 번도 쓰이지 않은
        항목만 가능하고, 기본 항목은 삭제할 수 없습니다. 모든 변경은 활동 로그에
        남습니다. 이름을 바꾸면 과거 기록에도 새 이름으로 표시됩니다.
      </p>

      {categories.map((cat) => {
        const rows = options.filter((o) => o.category === cat);
        return (
          <section key={cat} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{categoryTitle[cat]}</h2>
            <ul className="flex flex-col gap-2">
              {rows.map((o) => (
                <li key={o.id} className="rounded-md border border-border p-3">
                  <ActionForm
                    action={updateConfigAction}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="id" value={String(o.id)} />
                    <input
                      name="label"
                      defaultValue={o.label}
                      required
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
                  <div className="mt-2">
                    {o.is_system ? (
                      <p className="text-xs text-muted-foreground">
                        기본 항목: 이름 변경과 비활성화만 가능
                      </p>
                    ) : (
                      <DeleteOptionForm id={String(o.id)} label={o.label} />
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <ActionForm
              action={addConfigAction}
              className="flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="category" value={cat} />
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
          </section>
        );
      })}
    </>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">목록·설정 관리</h1>
        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← 홈으로
        </Link>
      </div>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <SettingsPanel />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
