"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

async function callRpc(
  fn: string,
  args: Record<string, unknown>
): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: toActionError(error.message) };
  revalidatePath("/admin/settings");
  return {};
}

export async function addConfigAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("config_add", {
    p_category: String(formData.get("category") ?? ""),
    p_label: String(formData.get("label") ?? ""),
    p_sort: 100,
  });
}

export async function updateConfigAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("config_update", {
    p_id: Number(formData.get("id")),
    p_label: String(formData.get("label") ?? ""),
    p_sort: Number(formData.get("sort") ?? 100),
    p_active: formData.get("active") === "on",
  });
}

export async function deleteConfigAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("config_delete", { p_id: Number(formData.get("id")) });
}
