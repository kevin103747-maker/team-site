import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Discord 닉네임이 바뀌었다면 사이트에도 반영합니다.
      // 실패해도 로그인은 막지 않습니다.
      try {
        await supabase.rpc("refresh_my_profile");
      } catch {
        // 무시
      }
      return NextResponse.redirect(`${origin}/`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
