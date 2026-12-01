import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionInfo } from "@/lib/auth/session";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";

async function PendingContent() {
  const info = await getSessionInfo();
  if (!info) redirect("/login");

  const p = info.profile;

  if (p && p.status === "active") {
    if (!info.consented) redirect("/consent");
    if (p.role !== "pending") redirect("/");
  }

  let title = "승인 대기 중";
  let body =
    "가입 신청이 접수되었습니다. 운영진이 확인하면 이용할 수 있습니다. 승인 후 이 페이지를 새로고침해 주세요.";

  if (!p) {
    title = "계정 정보를 불러오지 못했습니다";
    body = "운영진에게 문의해 주세요.";
  } else if (p.status === "rejected") {
    title = "가입이 승인되지 않았습니다";
    body = "자세한 내용은 Discord에서 운영진에게 문의해 주세요.";
  } else if (p.status === "inactive") {
    title = "비활성 계정입니다";
    body =
      "현재 휴식 또는 활동 종료 상태입니다. 복귀를 원하면 운영진에게 알려 주세요.";
  }

  return (
    <>
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      {p && (
        <p className="text-sm text-muted-foreground">
          로그인 계정: {p.display_name}
        </p>
      )}
    </>
  );
}

export default function PendingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <p className="text-sm tracking-widest text-muted-foreground">
        K-POP PRODUCTION TEAM
      </p>
      <Suspense
        fallback={<p className="text-muted-foreground">불러오는 중...</p>}
      >
        <PendingContent />
      </Suspense>
      <div className="flex items-center gap-3">
        <LogoutButton />
        <ThemeToggle />
      </div>
    </main>
  );
}
