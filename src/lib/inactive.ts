import { createClient } from "@/lib/supabase/server";

// 비활성 계정의 id 모음. 로그인 정보를 읽은 뒤(Suspense 안)에서만 호출하세요.
export async function getInactiveIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("inactive_user_ids");
  return new Set((data ?? []) as string[]);
}
