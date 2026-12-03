import { Suspense } from "react";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, getOptionGroups } from "@/lib/songs";
import { emptyLeadInitial } from "@/lib/leads";
import { LeadForm } from "@/components/lead-form";
import { createLeadAction } from "./actions";

async function NewLeadContent() {
  await requireAccess("member");
  const groups = await getOptionGroups();

  return (
    <LeadForm
      action={createLeadAction}
      genres={activeOrKept(groups.song_genre)}
      initial={emptyLeadInitial}
      submitLabel="리드 등록"
      cancelHref="/leads"
    />
  );
}

export default function NewLeadPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">새 리드 등록</h1>
        <p className="text-sm text-muted-foreground">
          받은 리드를 팀에 공유합니다. 등록하면 모든 멤버가 볼 수 있고, 관심
          있는 멤버가 이 리드로 곡을 시작할 수 있습니다.
        </p>
      </div>
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}
      >
        <NewLeadContent />
      </Suspense>
    </main>
  );
}
