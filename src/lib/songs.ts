import { createClient } from "@/lib/supabase/server";

export type ConfigOption = {
  id: number;
  category: string;
  label: string;
  sort_order: number;
  is_active: boolean;
};

export type OptionGroups = Record<string, ConfigOption[]>;

export async function getOptionGroups(): Promise<OptionGroups> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("config_options")
    .select("id, category, label, sort_order, is_active")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  const groups: OptionGroups = {};
  for (const option of (data ?? []) as ConfigOption[]) {
    if (!groups[option.category]) groups[option.category] = [];
    groups[option.category].push(option);
  }
  return groups;
}

// 사용 중인 항목만 보여주되, 이미 선택돼 있는 항목은 비활성이어도 남겨 둡니다.
export function activeOrKept(
  list: ConfigOption[] | undefined,
  keep: number[] = []
): ConfigOption[] {
  return (list ?? []).filter((o) => o.is_active || keep.includes(o.id));
}

export function buildLabelMap(groups: OptionGroups): Map<number, string> {
  const map = new Map<number, string>();
  for (const list of Object.values(groups)) {
    for (const option of list) map.set(option.id, option.label);
  }
  return map;
}

export const memberStatusLabel: Record<string, string> = {
  invited: "초대됨",
  requested: "요청함",
  active: "참여 중",
  declined: "거절",
  withdrawn: "철회",
  left: "나감",
  removed: "제거됨",
};

// http(s) 링크만 클릭 가능한 링크로 만듭니다.
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : null;
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}
