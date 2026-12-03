"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toActionError } from "@/lib/action-state";
import {
  collectValues,
  numberList,
  parseReferences,
  type SongFormState,
} from "@/lib/song-form";

export async function createSongAction(
  _prev: SongFormState,
  formData: FormData
): Promise<SongFormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_song", {
    p_title: String(formData.get("title") ?? ""),
    p_status_id: Number(formData.get("status")) || null,
    p_description: String(formData.get("description") ?? ""),
    p_thread_url: String(formData.get("thread_url") ?? ""),
    p_genre_ids: numberList(formData, "genres"),
    p_seeking_ids: numberList(formData, "seeking"),
    p_references: parseReferences(formData),
    p_role_ids: numberList(formData, "roles"),
  });

  if (error) {
    return {
      error: toActionError(error.message),
      values: collectValues(formData),
      nonce: Date.now(),
    };
  }

  redirect(`/songs/${String(data)}`);
}
