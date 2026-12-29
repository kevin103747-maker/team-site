import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type ExportTable = {
  key: string;
  label: string;
  rpc?: string;
  order: string[];
};

export const exportTables: ExportTable[] = [
  { key: "profiles", label: "멤버", order: ["id"] },
  { key: "policy_versions", label: "운영방침 버전", order: ["version"] },
  { key: "consents", label: "동의 기록", order: ["id"] },
  { key: "activity_log", label: "활동 로그", order: ["id"] },
  { key: "config_options", label: "선택 목록", order: ["id"] },
  {
    key: "songs",
    label: "곡",
    rpc: "export_songs",
    order: ["id"],
  },
  { key: "song_genres", label: "곡 장르", order: ["song_id", "option_id"] },
  {
    key: "song_seeking_roles",
    label: "곡이 구하는 역할",
    order: ["song_id", "option_id"],
  },
  { key: "song_references", label: "레퍼런스", order: ["id"] },
  { key: "song_members", label: "곡 참여 기록", order: ["id"] },
  {
    key: "song_member_roles",
    label: "참여자 역할",
    order: ["member_id", "option_id"],
  },
  { key: "song_samples", label: "샘플 기록", order: ["id"] },
  { key: "song_sample_confirms", label: "샘플 확인", order: ["id"] },
  { key: "song_agreements", label: "합의 기록", order: ["id"] },
  {
    key: "song_agreement_confirms",
    label: "합의 동의",
    order: ["agreement_id", "user_id"],
  },
  { key: "song_pitches", label: "피칭 기록", order: ["id"] },
  { key: "song_pitch_events", label: "피칭 진행 기록", order: ["id"] },
  { key: "leads", label: "리드", order: ["id"] },
  { key: "lead_views", label: "리드 열람 기록", order: ["lead_id", "user_id"] },
  {
    key: "record_hide_events",
    label: "숨김·해제 이력",
    rpc: "export_hide_events",
    order: ["id"],
  },
];

export function findTable(key: string): ExportTable | undefined {
  return exportTables.find((t) => t.key === key);
}

const PAGE = 1000;

type PageResult = { data: unknown; error: { message: string } | null };

function pageQuery(
  supabase: Client,
  t: ExportTable,
  from: number,
  to: number
): PromiseLike<PageResult> {
  if (t.rpc) {
    let q = supabase.rpc(t.rpc);
    for (const col of t.order) q = q.order(col);
    return q.range(from, to);
  }
  let q = supabase.from(t.key).select("*");
  for (const col of t.order) q = q.order(col);
  return q.range(from, to);
}

// 서버가 한 번에 돌려주는 행 수에 한도가 있어서, 받은 만큼만 건너뛰며 이어서 읽습니다.
export async function fetchTable(
  supabase: Client,
  t: ExportTable
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await pageQuery(supabase, t, from, from + PAGE - 1);
    if (error) throw new Error(`${t.label}(${t.key}): ${error.message}`);
    const chunk = (data ?? []) as Record<string, unknown>[];
    if (chunk.length === 0) break;
    rows.push(...chunk);
    from += chunk.length;
  }
  return rows;
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  // 엑셀이 수식으로 실행하지 않도록, 위험한 문자로 시작하는 글자 값 앞에 작은따옴표를 붙입니다.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  const columns = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) columns.add(key);
  }
  const header = [...columns];
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(header.map((col) => csvCell(row[col])).join(","));
  }
  // 맨 앞의 \uFEFF는 엑셀이 한글을 깨뜨리지 않게 하는 표시입니다.
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

// 파일 이름에 넣을 한국 시간 (예: 20261203-1530)
export function kstStamp(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}${get("month")}${get("day")}-${get("hour")}${get("minute")}`;
}
