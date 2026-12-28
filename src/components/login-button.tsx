"use client";

import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/ui";

export function LoginButton() {
  async function handleLogin() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  }

  return (
    <button
      type="button"
      onClick={handleLogin}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-point px-4 py-3 text-[15px] font-semibold text-point-foreground shadow-sm hover:opacity-90"
    >
      Discord로 로그인
      <Icon name="arrow" size={16} />
    </button>
  );
}
