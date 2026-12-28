import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin-shell";
import { PolicyPublishForm } from "@/components/policy-publish-form";
import { btnSecondary } from "@/components/ui";

async function PolicyAdmin() {
  await requireAccess("owner");
  const supabase = await createClient();

  const { data: latest } = await supabase
    .from("policy_versions")
    .select("version, title, body, consent_items")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const itemsText = ((latest?.consent_items ?? []) as {
    type: string;
    text: string;
  }[])
    .map((i) => `${i.type}: ${i.text}`)
    .join("\n");

  return (
    <>
      <section className="surface flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-xs text-muted-foreground">현재 최신 버전</p>
          <p className="mt-0.5 font-semibold">
            {latest ? `${latest.title} (${latest.version})` : "없음"}
          </p>
        </div>
        <Link href="/policy" className={btnSecondary}>
          현재 운영방침 보기
        </Link>
      </section>
      <p className="text-sm text-muted-foreground">
        아래 칸에는 최신 버전의 내용이 미리 채워져 있습니다. 고친 뒤 새 버전
        이름으로 게시하세요.
      </p>
      <PolicyPublishForm
        initialTitle={latest?.title ?? ""}
        initialBody={latest?.body ?? ""}
        initialItems={itemsText}
      />
    </>
  );
}

export default function AdminPolicyPage() {
  return (
    <AdminShell
      title="운영방침 게시"
      desc="새 버전을 게시하면 모든 멤버가 다시 동의해야 합니다."
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-20 animate-pulse rounded-2xl bg-muted" />
            <div className="h-72 animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <PolicyAdmin />
      </Suspense>
    </AdminShell>
  );
}
