"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";
import { collectValues } from "@/lib/song-form";
import type { PitchFormState } from "@/lib/pitches";

const UUID = /^[0-9a-f-]{36}$/i;

export async function recordPitchAction(
  _prev: PitchFormState,
  formData: FormData
): Promise<PitchFormState> {
  const fail = (error: string): PitchFormState => ({
    error,
    values: collectValues(formData),
    nonce: Date.now(),
  });
  const text = (name: string) => String(formData.get(name) ?? "");

  const songId = text("song");
  if (!UUID.test(songId)) return fail("곡을 찾을 수 없습니다.");

  // 진행자를 비우면 DB가 기록하는 사람으로 정합니다
  const handler = text("handler");
  const handlerId = UUID.test(handler) ? handler : null;

  const leadRaw = text("lead");
  const leadId = leadRaw ? Number(leadRaw) : null;
  if (leadId !== null && (!Number.isInteger(leadId) || leadId < 1)) {
    return fail("리드를 찾을 수 없습니다.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_pitch", {
    p_song: songId,
    p_target: text("target"),
    p_submitted_on: text("submitted_on") || null,
    p_handler: handlerId,
    p_lead: leadId,
    p_version_label: text("version_label"),
    p_proof: text("proof"),
    p_note: text("note"),
  });
  if (error) return fail(toActionError(error.message));

  revalidatePath(`/songs/${songId}`);
  return { done: true, nonce: Date.now() };
}

export async function addPitchEventAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const songId = String(formData.get("song") ?? "");
  if (!UUID.test(songId)) return { error: "곡을 찾을 수 없습니다." };

  const pitchId = Number(formData.get("pitch"));
  if (!Number.isInteger(pitchId) || pitchId < 1) {
    return { error: "피칭 기록을 찾을 수 없습니다." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_pitch_event", {
    p_pitch: pitchId,
    p_type: String(formData.get("type") ?? ""),
    p_note: String(formData.get("note") ?? ""),
  });
  if (error) return { error: toActionError(error.message) };

  revalidatePath(`/songs/${songId}`);
  return {};
}
