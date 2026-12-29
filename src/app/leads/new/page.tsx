import { Suspense } from "react";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, getOptionGroups } from "@/lib/songs";
import { emptyLeadInitial } from "@/lib/leads";
import { LeadForm } from "@/components/lead-form";
import { createLeadAction } from "./actions";

async function NewLeadContent() {
  const { userId } = await requireAccess("member");
  const groups = await getOptionGroups();

  return (
    <LeadForm
      action={createLeadAction}
      genres={activeOrKept(groups.song_genre)}
      initial={emptyLeadInitial}
      submitLabel="리드 등록"
      cancelHref="/leads"
      draftUserId={userId}
    />
  );
}

export default function NewLeadPage() {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-3xl px-6 pb-7 pt-7">
          <h1 className="text-2xl font-bold tracking-tight">새 리드 등록</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            받은 리드를 팀에 공유합니다. 등록하면 모든 멤버가 볼 수 있고, 관심
            있는 멤버가 이 리드로 곡을 시작할 수 있습니다.
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-6 py-8">
        <Suspense
          fallback={
            <div className="h-64 animate-pulse rounded-2xl bg-muted" />
          }
        >
          <NewLeadContent />
        </Suspense>
      </div>
    </main>
  );
}
