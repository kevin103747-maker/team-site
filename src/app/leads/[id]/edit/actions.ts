"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError } from "@/lib/action-state";
import { collectValues, type SongFormState } from "@/lib/song-form";
import { readLeadForm } from "@/lib/leads";

export async function updateLeadAction(
  _prev: SongFormState,
  formData: FormData
): Promise<SongFormState> {
  const fail = (error: string): SongFormState => ({
    error,
    values: collectValues(formData),
    nonce: Date.now(),
  });

  const id = Number(formData.get("lead_id"));
  if (!Number.isInteger(id) || id < 1) return fail("리드를 찾을 수 없습니다.");

  const parsed = readLeadForm(formData);
  if (!parsed.ok) return fail(parsed.error);

  const supabase = await createClient();

  // 곡이 연결된 요청 곡 번호까지는 줄이지 못하게 막습니다 (번호가 밀려 엉뚱한 곡을 가리키는 것 방지)
  const { data: linked } = await supabase
    .from("songs")
    .select("lead_track_no")
    .eq("lead_id", id)
    .not("lead_track_no", "is", null);
  const maxNo = Math.max(
    0,
    ...((linked ?? []) as { lead_track_no: number }[]).map((r) =>
      Number(r.lead_track_no)
    )
  );
  if (parsed.fields.p_tracks.length < maxNo) {
    return fail(
      `요청 곡 #${maxNo}에 연결된 곡이 있어 요청 곡을 ${maxNo}개 미만으로 줄일 수 없습니다.`
    );
  }

  const { error } = await supabase.rpc("update_lead", {
    p_lead: id,
    ...parsed.fields,
  });
  if (error) return fail(toActionError(error.message));

  revalidatePath(`/leads/${id}`);
  revalidatePath("/leads");
  redirect(`/leads/${id}`);
}
