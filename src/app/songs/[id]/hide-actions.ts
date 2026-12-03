"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/action-state";

function text(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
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

export async function hideRecordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const type = text(formData, "type");
  const group = numOrNull(formData, "group");
  const song = text(formData, "song");
  if (!type || group === null) return fail("기록 정보를 찾지 못했습니다.");

  const reason = text(formData, "reason");
  const supabase = await createClient();
  const { error } = await supabase.rpc("hide_record", {
    p_type: type,
    p_group: group,
    p_reason: reason === "" ? null : reason,
  });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}

export async function unhideRecordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const type = text(formData, "type");
  const group = numOrNull(formData, "group");
  const song = text(formData, "song");
  if (!type || group === null) return fail("기록 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("unhide_record", {
    p_type: type,
    p_group: group,
  });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}
