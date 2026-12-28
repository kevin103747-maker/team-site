import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionInfo } from "@/lib/auth/session";
import { Avatar, Icon, btnSecondary } from "@/components/ui";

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

  // 위의 이동 규칙을 지나왔다면, 활동 상태 계정은 승인을 기다리는 중입니다.
  const waiting = !!p && p.status === "active";

  return (
    <>
      <span
        className={
          "grid h-12 w-12 place-items-center rounded-full " +
          (waiting
            ? "bg-point/25 text-point-text"
            : "bg-muted text-muted-foreground")
        }
      >
        <Icon name={waiting ? "clock" : "flag"} size={24} />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {p && (
        <p className="flex items-center gap-2 rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          <Avatar name={p.display_name} size={22} />
          <span>
            로그인 계정:{" "}
            <span className="font-medium text-foreground">
              {p.display_name}
            </span>
          </span>
        </p>
      )}
      {waiting && (
        <div>
          <a href="/pending" className={btnSecondary}>
            승인됐는지 확인하기
          </a>
        </div>
      )}
    </>
  );
}

export default function PendingPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-lg flex-col justify-center px-6 pb-16">
      <div className="surface rise flex flex-col gap-5 p-8">
        <p className="text-xs tracking-widest text-muted-foreground">
          K-POP PRODUCTION TEAM
        </p>
        <Suspense
          fallback={
            <div className="flex flex-col gap-3">
              <div className="h-12 w-12 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-48 animate-pulse rounded-md bg-muted" />
              <div className="h-12 animate-pulse rounded-xl bg-muted" />
            </div>
          }
        >
          <PendingContent />
        </Suspense>
      </div>
    </main>
  );
}
