// 피칭 기록 화면에서 쓰는 타입과 도우미 (서버·클라이언트 공용, 서버 전용 코드 없음)

export type PitchEventType =
  | "submitted"
  | "accepted"
  | "rejected"
  | "no_response"
  | "withdrawn"
  | "note";

export const eventLabel: Record<PitchEventType, string> = {
  submitted: "제출됨",
  accepted: "채택",
  rejected: "불채택",
  no_response: "무응답",
  withdrawn: "철회",
  note: "메모 추가",
};

export const eventChoices: PitchEventType[] = [
  "accepted",
  "rejected",
  "no_response",
  "withdrawn",
  "submitted",
  "note",
];

export type PitchFormState = {
  error?: string;
  values?: Record<string, string[]>;
  done?: boolean;
  nonce?: number;
};

export type SnapParticipant = {
  user_id: string;
  name: string;
  roles?: unknown;
  account_active?: boolean;
};
export type SnapSample = { source_name: string };
export type SnapAgreement = {
  title: string;
  version_no: number;
  confirmed?: { user_id: string }[];
};

export type Pitch = {
  id: number;
  song_id: string;
  target_name: string;
  submitted_on: string;
  handler_id: string;
  handler_name: string;
  lead_id: number | null;
  version_label: string | null;
  proof_location: string | null;
  note: string | null;
  participants_snapshot: unknown;
  samples_snapshot: unknown;
  agreements_snapshot: unknown;
  created_by_name: string;
  created_at: string;
};

export type PitchEvent = {
  id: number;
  pitch_id: number;
  event_type: PitchEventType;
  note: string | null;
  actor_name: string;
  created_at: string;
};

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

// 역할 이름은 배열이든 글자든 모두 받아서 글자로 만듭니다
export function rolesText(roles: unknown): string {
  if (Array.isArray(roles)) return roles.map(String).join(", ");
  if (typeof roles === "string") return roles;
  return "";
}

export function snapParticipants(p: Pitch): SnapParticipant[] {
  return asArray<SnapParticipant>(p.participants_snapshot);
}

export function snapSamples(p: Pitch): SnapSample[] {
  return asArray<SnapSample>(p.samples_snapshot);
}

// 제출 당시 피칭 동의 합의별 확인 현황 (제출 당시 활동 계정이던 참여자 기준)
export function agreementSummary(p: Pitch) {
  const eligible = snapParticipants(p).filter(
    (x) => x.account_active !== false
  );
  return asArray<SnapAgreement>(p.agreements_snapshot).map((a) => {
    const confirmed = new Set(
      asArray<{ user_id: string }>(a.confirmed).map((c) => c.user_id)
    );
    const waiting = eligible
      .filter((x) => !confirmed.has(x.user_id))
      .map((x) => x.name);
    return {
      title: a.title,
      version: a.version_no,
      done: eligible.length - waiting.length,
      total: eligible.length,
      waiting,
    };
  });
}

// 메모를 뺀 가장 최근 상태. 상태 이벤트가 없으면 "제출됨"
export function currentStatus(events: PitchEvent[]): PitchEventType {
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].event_type !== "note") return events[i].event_type;
  }
  return "submitted";
}

// 외부 제출 양식에 붙여넣기 좋은 글.
// 내부 메모·근거 자료 위치·합의 확인 현황은 넣지 않습니다.
export function buildCopyText(songTitle: string, p: Pitch): string {
  const parts = snapParticipants(p);
  const samples = snapSamples(p);
  const lines = [
    "[피칭 제출 정보]",
    `곡: ${songTitle}`,
    `제출처: ${p.target_name}`,
    `제출일: ${p.submitted_on}`,
    `제출 버전: ${p.version_label ?? "미기재"}`,
    `진행자: ${p.handler_name}`,
    "",
    "참여자 및 역할:",
    ...(parts.length > 0
      ? parts.map((x) => {
          const r = rolesText(x.roles);
          return `- ${x.name}${r ? ` (${r})` : ""}`;
        })
      : ["- 없음"]),
    "",
    "사용 샘플:",
    ...(samples.length > 0
      ? samples.map((s) => `- ${s.source_name}`)
      : ["- 샘플 없음"]),
  ];
  return lines.join("\n");
}
