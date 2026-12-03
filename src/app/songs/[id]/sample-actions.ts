"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/action-state";

function text(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function orNull(s: string): string | null {
  return s === "" ? null : s;
}

function numOrNull(fd: FormData, key: string): number | null {
  const v = text(fd, key);
  if (v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

function fail(message: string): ActionState {
  return { error: message } as ActionState;
}

function ok(): ActionState {
  return {} as ActionState;
}

function toMessage(raw: string | undefined): string {
  const m = raw ?? "";
  return m.startsWith("TS: ")
    ? m.slice(4)
    : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

function readFields(fd: FormData) {
  const checkedOn = text(fd, "checked_on");
  return {
    p_source_name: text(fd, "source_name"),
    p_sample_type_id: numOrNull(fd, "sample_type_id"),
    p_provider: orNull(text(fd, "provider")),
    p_license_type_id: numOrNull(fd, "license_type_id"),
    p_terms_url: orNull(text(fd, "terms_url")),
    p_checked_on: /^\d{4}-\d{2}-\d{2}$/.test(checkedOn) ? checkedOn : null,
    p_proof: orNull(text(fd, "proof")),
    p_ai_tool: orNull(text(fd, "ai_tool")),
    p_used_at: orNull(text(fd, "used_at")),
    p_usage_id: numOrNull(fd, "usage_id"),
    p_song_version: orNull(text(fd, "song_version")),
    p_note: orNull(text(fd, "note")),
  };
}

export async function addSampleAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const song = text(formData, "song");
  if (!song) return fail("곡 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_sample", {
    p_song: song,
    ...readFields(formData),
  });
  if (error) return fail(toMessage(error.message));

  revalidatePath(`/songs/${song}`);
  return ok();
}

export async function reviseSampleAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const prev = numOrNull(formData, "prev");
  const song = text(formData, "song");
  if (prev === null) return fail("기록 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("revise_sample", {
    p_prev: prev,
    ...readFields(formData),
  });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}

export async function confirmSampleAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const sample = numOrNull(formData, "sample");
  const song = text(formData, "song");
  if (sample === null) return fail("기록 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_sample", { p_sample: sample });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}
