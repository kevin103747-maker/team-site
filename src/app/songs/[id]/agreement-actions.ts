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

export async function addAgreementAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const song = text(formData, "song");
  if (!song) return fail("곡 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_agreement", {
    p_song: song,
    p_category: text(formData, "category"),
    p_title: text(formData, "title"),
    p_body: text(formData, "body"),
  });
  if (error) return fail(toMessage(error.message));

  revalidatePath(`/songs/${song}`);
  return ok();
}

export async function reviseAgreementAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const prev = numOrNull(formData, "prev");
  const song = text(formData, "song");
  if (prev === null) return fail("기록 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("revise_agreement", {
    p_prev: prev,
    p_category: text(formData, "category"),
    p_title: text(formData, "title"),
    p_body: text(formData, "body"),
  });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}

export async function confirmAgreementAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const agreement = numOrNull(formData, "agreement");
  const song = text(formData, "song");
  if (agreement === null) return fail("기록 정보를 찾지 못했습니다.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_agreement", {
    p_agreement: agreement,
  });
  if (error) return fail(toMessage(error.message));

  if (song) revalidatePath(`/songs/${song}`);
  return ok();
}
