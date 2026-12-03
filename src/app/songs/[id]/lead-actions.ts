"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

export async function changeSongLeadAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const songId = String(formData.get("song") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(songId)) {
    return { error: "곡을 찾을 수 없습니다." };
  }

  // 리드를 비워서 보내면 연결 해제
  const leadRaw = String(formData.get("lead_id") ?? "");
  const leadId = leadRaw ? Number(leadRaw) : null;
  if (leadId !== null && (!Number.isInteger(leadId) || leadId < 1)) {
    return { error: "리드를 찾을 수 없습니다." };
  }

  const trackRaw = Number(formData.get("lead_track"));
  const trackNo =
    leadId !== null && Number.isInteger(trackRaw) && trackRaw > 0
      ? trackRaw
      : null;

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_song_lead", {
    p_song: songId,
    p_lead: leadId,
    p_track_no: trackNo,
  });
  if (error) return { error: toActionError(error.message) };

  revalidatePath(`/songs/${songId}`);
  revalidatePath("/songs");
  revalidatePath("/leads");
  if (leadId !== null) revalidatePath(`/leads/${leadId}`);
  return {};
}
