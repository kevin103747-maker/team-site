// 쓰던 내용을 "이 브라우저 탭 안에만" 잠깐 남기는 도우미입니다.
// - 서버(DB)로는 아무것도 보내지 않습니다.
// - 저장 키에 로그인한 사람의 번호가 들어가서, 같은 PC에서 다른 계정으로 들어와도 보이지 않습니다.
// - 24시간이 지나면 없는 것으로 칩니다. 저장·취소·지우기·로그아웃 때도 지웁니다.
// - 탭을 닫으면 사라집니다. 탭을 닫아도 남기려면 아래 sessionStorage를 localStorage로 바꾸세요.

export type DraftValues = Record<string, string[]>;

const PREFIX = "draft:";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function store(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function draftKey(kind: "song" | "lead", userId: string): string {
  return `${PREFIX}${kind}:${userId}`;
}

// ---------- 무엇을 저장하는지 (여기에 없는 칸은 저장하지 않습니다) ----------

export function keepSongDraft(name: string): boolean {
  return (
    ["title", "description", "genres", "seeking", "roles", "thread_url"].includes(
      name
    ) || /^ref_(title|url|note)_\d+$/.test(name)
  );
}

// 리드는 받은 내용(원문)·제공처·요청 곡을 저장하지 않습니다.
export function keepLeadDraft(name: string): boolean {
  return name === "title" || name === "deadline_at";
}

// 저장된 레퍼런스 칸이 몇 줄 필요한지 셉니다.
export function refRowsNeeded(values: DraftValues, max: number): number {
  let n = 1;
  for (let i = 0; i < max; i++) {
    const filled = ["ref_title_", "ref_url_", "ref_note_"].some(
      (k) => (values[`${k}${i}`]?.[0] ?? "") !== ""
    );
    if (filled) n = i + 1;
  }
  return n;
}

// ---------- 읽기·쓰기·지우기 ----------

// 저장된 글자 그대로를 돌려줍니다. 없거나 24시간이 지났으면 빈 글자.
export function readDraftText(key: string): string {
  const s = store();
  if (!s) return "";
  const raw = s.getItem(key);
  if (!raw) return "";
  try {
    const data = JSON.parse(raw) as { t?: unknown };
    if (typeof data.t !== "number" || Date.now() - data.t > MAX_AGE_MS) {
      s.removeItem(key);
      return "";
    }
    return raw;
  } catch {
    s.removeItem(key);
    return "";
  }
}

export function parseDraft(raw: string): DraftValues | null {
  try {
    const data = JSON.parse(raw) as { v?: unknown };
    if (!data.v || typeof data.v !== "object") return null;
    const out: DraftValues = {};
    for (const [k, arr] of Object.entries(data.v as Record<string, unknown>)) {
      if (Array.isArray(arr) && arr.every((x) => typeof x === "string")) {
        out[k] = arr as string[];
      }
    }
    return out;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, values: DraftValues) {
  try {
    store()?.setItem(key, JSON.stringify({ t: Date.now(), v: values }));
  } catch {
    // 저장 공간이 없거나 막혀 있으면 조용히 넘어갑니다. 임시 저장은 덤이에요.
  }
}

export function clearDraft(key: string) {
  try {
    store()?.removeItem(key);
  } catch {
    // 무시
  }
}

// 로그아웃할 때 이 탭에 남은 임시 저장을 모두 지웁니다.
export function clearAllDrafts() {
  const s = store();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => s.removeItem(k));
}

// ---------- 폼에서 값 모으기 ----------

export function formToValues(form: HTMLFormElement): DraftValues {
  const fd = new FormData(form);
  const out: DraftValues = {};
  for (const key of new Set(Array.from(fd.keys()))) {
    if (key.startsWith("$")) continue;
    out[key] = fd.getAll(key).filter((x): x is string => typeof x === "string");
  }
  return out;
}

export function pickKept(
  values: DraftValues,
  keep: (name: string) => boolean
): DraftValues {
  const out: DraftValues = {};
  for (const [k, v] of Object.entries(values)) {
    if (keep(k)) out[k] = v;
  }
  return out;
}

export function hasContent(values: DraftValues): boolean {
  return Object.values(values).some((arr) => arr.some((s) => s.trim() !== ""));
}
