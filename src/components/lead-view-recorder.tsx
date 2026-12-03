"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function LeadViewRecorder({ leadId }: { leadId: number }) {
  useEffect(() => {
    const supabase = createClient();
    // 결과를 기다리지 않고 조용히 기록합니다 (실패해도 화면에는 영향 없음)
    supabase.rpc("record_lead_view", { p_lead: leadId }).then(
      () => {},
      () => {}
    );
  }, [leadId]);

  return null;
}
