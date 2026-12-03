"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

function leadIdOf(formData: FormData): number | null {
  const n = Number(formData.get("lead_id"));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function setLeadClosedAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = leadIdOf(formData);
  if (!id) return { error: "리드를 찾을 수 없습니다." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lead_closed", {
    p_lead: id,
    p_closed: formData.get("closed") === "1",
  });
  if (error) return { error: toActionError(error.message) };

  revalidatePath(`/leads/${id}`);
  revalidatePath("/leads");
  return {};
}

export async function deleteLeadAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = leadIdOf(formData);
  if (!id) return { error: "리드를 찾을 수 없습니다." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_lead", { p_lead: id });
  if (error) return { error: toActionError(error.message) };

  revalidatePath("/leads");
  redirect("/leads");
}
