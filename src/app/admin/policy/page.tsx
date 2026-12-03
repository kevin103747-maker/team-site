import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { PolicyPublishForm } from "@/components/policy-publish-form";
import { ThemeToggle } from "@/components/theme-toggle";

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
      <p className="text-sm text-muted-foreground">
        현재 최신 버전: {latest ? `${latest.title} (${latest.version})` : "없음"}.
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
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">운영방침 게시</h1>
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
        <PolicyAdmin />
      </Suspense>
      <div>
        <ThemeToggle />
      </div>
    </main>
  );
}
