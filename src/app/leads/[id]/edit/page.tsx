import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccess } from "@/lib/auth/session";
import { activeOrKept, getOptionGroups } from "@/lib/songs";
import { leadToInitial, type LeadRow } from "@/lib/leads";
import { LeadForm } from "@/components/lead-form";
import { updateLeadAction } from "./actions";

async function EditLeadContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const leadId = Number(id);
  if (!Number.isInteger(leadId) || leadId < 1) notFound();

  const { userId, profile } = await requireAccess("member");
  const supabase = await createClient();

  const [leadRes, groups, linkedRes] = await Promise.all([
    supabase.from("leads").select("*").eq("id", leadId).maybeSingle(),
    getOptionGroups(),
    supabase
      .from("songs")
      .select("lead_track_no")
      .eq("lead_id", leadId)
      .not("lead_track_no", "is", null),
  ]);

  const lead = leadRes.data as LeadRow | null;
  if (!lead) notFound();
  if (lead.created_by !== userId && profile.role !== "owner") {
    redirect(`/leads/${leadId}`);
  }

  const keep = (lead.tracks ?? []).flatMap((t) => t.genre_ids ?? []);
  const maxNo = Math.max(
    0,
    ...((linkedRes.data ?? []) as { lead_track_no: number }[]).map((r) =>
      Number(r.lead_track_no)
    )
  );

  return (
    <>
      {maxNo > 0 && (
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          요청 곡 #{maxNo}까지는 연결된 곡이 있어 개수를 줄일 수 없습니다. 내용은
          자유롭게 고칠 수 있습니다.
        </p>
      )}
      <LeadForm
        action={updateLeadAction}
        genres={activeOrKept(groups.song_genre, keep)}
        initial={leadToInitial(lead)}
        submitLabel="수정 저장"
        cancelHref={`/leads/${leadId}`}
        leadId={leadId}
      />
    </>
  );
}

export default function EditLeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main>
      <section className="bg-hero">
        <div className="mx-auto max-w-3xl px-6 pb-7 pt-7">
          <h1 className="text-2xl font-bold tracking-tight">리드 수정</h1>
        </div>
      </section>
      <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
        <Suspense
          fallback={
            <div className="h-64 animate-pulse rounded-2xl bg-muted" />
          }
        >
          <EditLeadContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
