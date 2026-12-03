import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/songs";
import { exportTables, findTable } from "@/lib/export";

type LogRow = {
  id: number;
  created_at: string;
  details: {
    format?: string;
    scope?: string;
    sha256?: string;
    rows?: number;
  } | null;
};

const card = "flex flex-col gap-4 rounded-xl border border-border bg-card p-5";
const primaryBtn =
  "rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground";
const subtleBtn =
  "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground";
const WARN_DAYS = 30;

function scopeLabel(scope: string | undefined, format: string | undefined) {
  if (scope === "all") return "전체 백업 (JSON)";
  const table = scope ? findTable(scope) : undefined;
  return `${table?.label ?? scope ?? "?"} (${(format ?? "").toUpperCase()})`;
}

async function ExportPanel() {
  await requireAccess("owner");
  const supabase = await createClient();

  const { data } = await supabase
    .from("activity_log")
    .select("id, created_at, details")
    .eq("action", "data_export")
    .order("id", { ascending: false })
    .limit(5);
  const logs = (data ?? []) as LogRow[];

  const lastFull = logs.find((l) => l.details?.scope === "all");
  const days = lastFull
    ? Math.floor(
        (Date.now() - new Date(lastFull.created_at).getTime()) / 86400000
      )
    : null;
  const stale = days === null || days >= WARN_DAYS;

  return (
    <>
      <section
        className={
          card + (stale ? " border-foreground/60" : "")
        }
      >
        <h2 className="font-semibold">백업 상태</h2>
        {days === null ? (
          <p className="text-sm">
            아직 전체 백업을 내보낸 적이 없습니다. 지금 한 번 받아 두세요.
          </p>
        ) : stale ? (
          <p className="text-sm">
            마지막 전체 백업이 {days}일 전입니다. 월 1회 이상 받아 두기로 한
            규칙에 맞춰 새로 받아 주세요.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            마지막 전체 백업은 {days}일 전({formatDateTime(lastFull!.created_at)}
            )입니다.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Supabase 무료 플랜에는 자동 백업이 없어서, 이 파일이 유일한 복구용
          사본입니다.
        </p>
      </section>

      <section className={card}>
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">전체 백업 (JSON)</h2>
          <p className="text-sm text-muted-foreground">
            표 {exportTables.length}개를 한 파일로 받습니다. 숨김 처리된 기록의
            내용과 숨김·해제 이력까지 모두 들어갑니다.
          </p>
        </div>
        <form method="post" action="/admin/export/download">
          <input type="hidden" name="format" value="json" />
          <button type="submit" className={primaryBtn}>
            전체 백업 내려받기
          </button>
        </form>
      </section>

      <section className={card}>
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">표별 CSV</h2>
          <p className="text-sm text-muted-foreground">
            엑셀이나 Numbers로 훑어볼 때 쓰세요. 복구용은 위의 JSON입니다.
            &quot;=&quot;, &quot;+&quot;, &quot;-&quot;, &quot;@&quot;로 시작하는
            글자 값 앞에는 수식 실행을 막으려고 작은따옴표를 붙였습니다.
          </p>
        </div>
        <form
          method="post"
          action="/admin/export/download"
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="format" value="csv" />
          <select
            name="table"
            aria-label="내보낼 표"
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            {exportTables.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
          <button type="submit" className={subtleBtn}>
            CSV 내려받기
          </button>
        </form>
      </section>

      <section className={card}>
        <h2 className="font-semibold">받은 뒤에 할 일</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          <li>
            파일을 <strong>프로젝트 폴더 밖</strong>에 저장하세요. 팀원 Discord
            ID와 숨김 기록 내용이 들어 있어서 GitHub에 올라가면 안 됩니다.
          </li>
          <li>
            개인 클라우드(Google Drive 등)의 비공개 폴더에 한 부 더 보관하세요.
          </li>
          <li>
            터미널에서 아래 명령으로 해시를 구해 아래 &quot;최근 내보내기&quot;의
            해시와 같은지 확인하세요. 같으면 서버가 만든 파일 그대로입니다.
          </li>
          <li>
            확인한 해시(파일 자체가 아닙니다)를 월 1회 Discord에 공유하세요.
          </li>
        </ol>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
          shasum -a 256 ~/Downloads/내려받은파일이름
        </pre>
      </section>

      <section className={card}>
        <h2 className="font-semibold">최근 내보내기</h2>
        {logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            아직 기록이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {logs.map((l) => (
              <li
                key={l.id}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
              >
                <p className="text-sm font-medium">
                  {scopeLabel(l.details?.scope, l.details?.format)}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {formatDateTime(l.created_at)} · {l.details?.rows ?? 0}행
                  </span>
                </p>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  SHA-256 {l.details?.sha256 ?? "-"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        내보내기는 표를 차례로 읽어 만드는 방식이라 같은 순간의 완전한
        스냅숏은 아닙니다. 다른 멤버가 기록을 올리는 중에 받으면 일부가 빠질 수
        있으니 가급적 조용한 때에 받으세요. 로그인 정보(auth.users)는 Supabase가
        관리하는 영역이라 포함하지 않습니다.
      </p>
    </>
  );
}

export default function ExportPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-bold tracking-tight">데이터 내보내기</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <ExportPanel />
      </Suspense>
    </main>
  );
}
