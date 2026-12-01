"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

export async function acceptConsentsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const version = String(formData.get("version") ?? "");
  const types = formData.getAll("types").map(String);

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_consents", {
    p_version: version,
    p_types: types,
  });

  if (error) return { error: toActionError(error.message) };

  redirect("/");
}
