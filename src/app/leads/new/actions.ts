"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toActionError } from "@/lib/action-state";
import { collectValues, type SongFormState } from "@/lib/song-form";
import { readLeadForm } from "@/lib/leads";

export async function createLeadAction(
  _prev: SongFormState,
  formData: FormData
): Promise<SongFormState> {
  const parsed = readLeadForm(formData);
  if (!parsed.ok) {
    return {
      error: parsed.error,
      values: collectValues(formData),
      nonce: Date.now(),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_lead", parsed.fields);

  if (error) {
    return {
      error: toActionError(error.message),
      values: collectValues(formData),
      nonce: Date.now(),
    };
  }

  redirect(`/leads/${String(data)}?welcome=1`);
}
