"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

const UUID = /^[0-9a-f-]{36}$/i;

export async function deleteSongAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const songId = String(formData.get("song") ?? "");
  if (!UUID.test(songId)) return { error: "곡을 찾을 수 없습니다." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_song", {
    p_song: songId,
    p_reason: String(formData.get("reason") ?? ""),
  });
  if (error) return { error: toActionError(error.message) };

  revalidatePath("/songs", "layout");
  revalidatePath("/leads", "layout");
  revalidatePath("/");
  redirect("/songs");
}

export async function restoreSongAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const songId = String(formData.get("song") ?? "");
  if (!UUID.test(songId)) return { error: "곡을 찾을 수 없습니다." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_song", { p_song: songId });
  if (error) return { error: toActionError(error.message) };

  revalidatePath("/admin/deleted-songs");
  revalidatePath("/songs", "layout");
  revalidatePath("/");
  return {};
}
