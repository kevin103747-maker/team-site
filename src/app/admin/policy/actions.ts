"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toActionError, type ActionState } from "@/lib/action-state";

export async function publishPolicyAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (formData.get("confirm") !== "on") {
    return { error: "확인 항목에 체크해 주세요." };
  }

  const version = String(formData.get("version") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  const itemsText = String(formData.get("items") ?? "");

  const items: { type: string; text: string }[] = [];
  for (const line of itemsText.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(":");
    const type = idx > 0 ? trimmed.slice(0, idx).trim() : "";
    const text = idx > 0 ? trimmed.slice(idx + 1).trim() : "";
    if (!/^[a-z_]+$/.test(type) || !text) {
      return {
        error:
          "동의 항목은 '코드: 문구' 형식으로 한 줄씩 적어 주세요. 코드는 영문 소문자와 밑줄만 쓸 수 있습니다.",
      };
    }
    items.push({ type, text });
  }
  if (items.length === 0) {
    return { error: "동의 항목을 한 줄 이상 적어 주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_policy", {
    p_version: version,
    p_title: title,
    p_body: body,
    p_items: items,
  });
  if (error) return { error: toActionError(error.message) };

  revalidatePath("/policy");
  // 새 버전이 게시되면 어드민도 다시 동의해야 하므로 동의 화면으로 이동합니다.
  redirect("/consent");
}
