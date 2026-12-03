"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

function numberList(formData: FormData, key: string): number[] {
  return formData
    .getAll(key)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
}

async function callRpc(
  fn: string,
  args: Record<string, unknown>
): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: toActionError(error.message) };
  revalidatePath("/songs", "layout");
  revalidatePath("/");
  return {};
}

export async function inviteAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("invite_to_song", {
    p_song: String(formData.get("song")),
    p_target: String(formData.get("target")),
  });
}

export async function cancelInviteAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("cancel_invite", { p_member_id: Number(formData.get("member")) });
}

export async function respondInviteAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("respond_invite", {
    p_member_id: Number(formData.get("member")),
    p_accept: formData.get("accept") === "1",
    p_role_ids: numberList(formData, "roles"),
  });
}

export async function requestJoinAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("request_join", {
    p_song: String(formData.get("song")),
    p_role_ids: numberList(formData, "roles"),
    p_message: String(formData.get("message") ?? ""),
  });
}

export async function respondRequestAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("respond_request", {
    p_member_id: Number(formData.get("member")),
    p_approve: formData.get("approve") === "1",
  });
}

export async function withdrawRequestAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("withdraw_request", { p_member_id: Number(formData.get("member")) });
}

export async function setMyRolesAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("set_my_roles", {
    p_member_id: Number(formData.get("member")),
    p_role_ids: numberList(formData, "roles"),
  });
}

export async function leaveSongAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("leave_song", { p_song: String(formData.get("song")) });
}

export async function transferLeaderAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("set_song_leader", {
    p_song: String(formData.get("song")),
    p_target: String(formData.get("target")),
  });
}

export async function removeParticipantAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return callRpc("remove_participant", { p_member_id: Number(formData.get("member")) });
}
