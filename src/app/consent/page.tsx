import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionInfo } from "@/lib/auth/session";
import { ConsentForm } from "@/components/consent-form";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

async function ConsentContent() {
  const info = await getSessionInfo();
  if (!info) redirect("/login");
  if (!info.profile || info.profile.status !== "active") redirect("/pending");
  if (info.consented) redirect("/");

  const supabase = await createClient();
  const { data: policy } = await supabase
    .from("policy_versions")
    .select("version, title, consent_items")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!policy) {
    return (
      <p className="text-muted-foreground">
        동의 문서가 아직 등록되지 않았습니다. 운영진에게 문의해 주세요.
      </p>
    );
  }

  return (
    <ConsentForm
      version={policy.version}
      title={policy.title}
      items={policy.consent_items as { type: string; text: string }[]}
    />
  );
}

export default function ConsentPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-10">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <h1 className="text-3xl font-bold">가입 동의</h1>
      <p className="text-muted-foreground">
        아래 항목을 읽고 모두 체크해야 가입 신청이 완료됩니다. 동의한 시각과
        문서 버전이 기록됩니다.
      </p>
      <Link
        href="/policy"
        className="text-sm text-muted-foreground underline hover:text-foreground"
      >
        운영방침 전문 보기
      </Link>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <ConsentContent />
      </Suspense>
      <div className="flex items-center gap-3">
        <LogoutButton />
        <ThemeToggle />
      </div>
    </main>
  );
}
