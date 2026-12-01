"use client";

import { createClient } from "@/lib/supabase/client";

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
      className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground"
    >
      Discord로 로그인
    </button>
  );
}
