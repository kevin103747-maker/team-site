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
  revalidatePath("/admin/members");
  return {};
}

export async function approveMemberAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("approve_member", { p_target: String(formData.get("target")) });
}

export async function rejectMemberAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("reject_member", { p_target: String(formData.get("target")) });
}

export async function setRoleAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("set_member_role", {
    p_target: String(formData.get("target")),
    p_role: String(formData.get("role")),
  });
}

export async function setStatusAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("set_member_status", {
    p_target: String(formData.get("target")),
    p_status: String(formData.get("status")),
  });
}
