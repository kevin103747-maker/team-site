import { numberList } from "@/lib/song-form";

export type LeadRef = { title: string; url: string | null; note: string };
export type LeadTrack = {
  no: number;
  title: string;
  concept: string;
  genre_ids: number[];
  refs: LeadRef[];
};
export type LeadRow = {
  id: number;
  title: string;
  provider: string | null;
  deadline_at: string | null;
  submit_limit: number | null;
  body: string;
  source_note: string | null;
  checklist: string[];
  tracks: LeadTrack[];
  closed_at: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
  updated_at: string;
};

export type LeadState = "open" | "closed" | "expired";

export function leadState(
  lead: { closed_at: string | null; deadline_at: string | null },
  now: number
): LeadState {
  if (lead.closed_at) return "closed";
  if (lead.deadline_at && Date.parse(lead.deadline_at) < now) return "expired";
  return "open";
}

function kstDay(ms: number): number {
  const text = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
  }).format(new Date(ms));
  return Date.parse(text + "T00:00:00Z");
}

export function deadlineLabel(
  lead: { closed_at: string | null; deadline_at: string | null },
  now: number
): string {
  const state = leadState(lead, now);
  if (state === "closed") return "종료";
  if (state === "expired") return "마감됨";
  if (!lead.deadline_at) return "마감일 없음";
  const diff = Math.round(
    (kstDay(Date.parse(lead.deadline_at)) - kstDay(now)) / 86400000
  );
  return diff <= 0 ? "오늘 마감" : `D-${diff}`;
}

// 서버(UTC)에서 한국 시간 입력칸 값으로 바꾸기 / 되돌리기
export function toKstInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(0, 16);
}

function fromKstInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const full = (value.length === 16 ? value + ":00" : value) + "+09:00";
  return Number.isNaN(Date.parse(full)) ? null : full;
}

// ---------- 화면 초기값 ----------
export type LeadFormInitial = {
  title: string;
  provider: string;
  deadline: string;
  submitLimit: string;
  body: string;
  sourceNote: string;
  checklist: string;
  tracks: {
    title: string;
    concept: string;
    genreIds: string[];
    refs: { title: string; url: string; note: string }[];
  }[];
};

export const emptyLeadInitial: LeadFormInitial = {
  title: "",
  provider: "",
  deadline: "",
  submitLimit: "",
  body: "",
  sourceNote: "",
  checklist: "",
  tracks: [],
};

export function leadToInitial(l: LeadRow): LeadFormInitial {
  return {
    title: l.title,
    provider: l.provider ?? "",
    deadline: toKstInput(l.deadline_at),
    submitLimit: l.submit_limit === null ? "" : String(l.submit_limit),
    body: l.body,
    sourceNote: l.source_note ?? "",
    checklist: (l.checklist ?? []).join("\n"),
    tracks: (l.tracks ?? []).map((t) => ({
      title: t.title,
      concept: t.concept,
      genreIds: (t.genre_ids ?? []).map(String),
      refs: (t.refs ?? []).map((r) => ({
        title: r.title,
        url: r.url ?? "",
        note: r.note ?? "",
      })),
    })),
  };
}

// ---------- 폼 읽기 (등록·수정 공통) ----------
export type LeadFormFields = {
  p_title: string;
  p_provider: string;
  p_deadline: string | null;
  p_submit_limit: number | null;
  p_body: string;
  p_source_note: string;
  p_checklist: string[];
  p_tracks: {
    title: string;
    concept: string;
    genre_ids: number[];
    refs: { title: string; url: string; note: string }[];
  }[];
};

const MAX_TRACKS = 10;
const MAX_REFS = 5;

export function readLeadForm(
  formData: FormData
): { ok: true; fields: LeadFormFields } | { ok: false; error: string } {
  const text = (name: string) => String(formData.get(name) ?? "");

  let deadline: string | null = null;
  const deadlineRaw = text("deadline_at").trim();
  if (deadlineRaw) {
    deadline = fromKstInput(deadlineRaw);
    if (!deadline) {
      return { ok: false, error: "마감 일시 형식이 올바르지 않습니다." };
    }
  }

  let limit: number | null = null;
  const limitRaw = text("submit_limit").trim();
  if (limitRaw) {
    limit = Number(limitRaw);
    if (!Number.isInteger(limit)) {
      return { ok: false, error: "제출 가능 곡 수는 정수로 입력해 주세요." };
    }
  }

  type Track = LeadFormFields["p_tracks"][number];
  const raw: { track: Track; blank: boolean }[] = [];
  for (let i = 0; i < MAX_TRACKS; i++) {
    if (!formData.has(`t${i}_title`)) break;
    const refs: Track["refs"] = [];
    for (let j = 0; j < MAX_REFS; j++) {
      refs.push({
        title: text(`t${i}_ref_title_${j}`),
        url: text(`t${i}_ref_url_${j}`),
        note: text(`t${i}_ref_note_${j}`),
      });
    }
    const track: Track = {
      title: text(`t${i}_title`),
      concept: text(`t${i}_concept`),
      genre_ids: numberList(formData, `t${i}_genres`),
      refs,
    };
    const blank =
      !track.title.trim() &&
      !track.concept.trim() &&
      track.genre_ids.length === 0 &&
      refs.every((r) => !r.title.trim() && !r.url.trim() && !r.note.trim());
    raw.push({ track, blank });
  }
  while (raw.length > 0 && raw[raw.length - 1].blank) raw.pop();
  if (raw.some((r) => r.blank)) {
    return {
      ok: false,
      error:
        "요청 곡 사이에 빈 칸이 있습니다. 비우려는 요청 곡은 맨 뒤 번호부터 지워 주세요.",
    };
  }

  return {
    ok: true,
    fields: {
      p_title: text("title"),
      p_provider: text("provider"),
      p_deadline: deadline,
      p_submit_limit: limit,
      p_body: text("body"),
      p_source_note: text("source_note"),
      p_checklist: text("checklist").split(/\r?\n/),
      p_tracks: raw.map((r) => r.track),
    },
  };
}
