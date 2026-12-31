import type { ReactNode } from "react";

/* ───────── 선 아이콘 ───────── */

export type IconName =
  | "plus"
  | "arrow"
  | "check"
  | "checkCircle"
  | "inbox"
  | "note"
  | "users"
  | "clock"
  | "file"
  | "flag";

const paths: Record<IconName, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </>
  ),
  inbox: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </>
  ),
  note: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
  flag: (
    <>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <path d="M4 22v-7" />
    </>
  ),
};

export function Icon({
  name,
  size = 16,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={"shrink-0 " + className}
    >
      {paths[name]}
    </svg>
  );
}

/* ───────── 흑백 아바타 (이름마다 회색 농도가 다름) ───────── */

const tones = [
  "bg-orange-200 text-orange-900 dark:bg-orange-400/25 dark:text-orange-100",
  "bg-emerald-200 text-emerald-900 dark:bg-emerald-400/25 dark:text-emerald-100",
  "bg-sky-200 text-sky-900 dark:bg-sky-400/25 dark:text-sky-100",
  "bg-amber-200 text-amber-900 dark:bg-amber-400/25 dark:text-amber-100",
  "bg-stone-300 text-stone-900 dark:bg-stone-500/40 dark:text-stone-100",
];

function toneOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return tones[h % tones.length];
}

export function Avatar({
  name,
  size = 28,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0] ?? "?";
  return (
    <span
      aria-hidden="true"
      className={
        "inline-grid shrink-0 place-items-center rounded-full font-semibold " +
        toneOf(name) +
        " " +
        className
      }
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {initial}
    </span>
  );
}

/* 겹쳐 놓은 아바타. 카드 위에서 쓰는 것을 기준으로 함 */
export function AvatarStack({
  names,
  max = 4,
  size = 24,
}: {
  names: string[];
  max?: number;
  size?: number;
}) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span
      className="flex items-center -space-x-1.5"
      title={names.join(", ")}
    >
      {shown.map((n, i) => (
        <Avatar
          key={`${n}-${i}`}
          name={n}
          size={size}
          className="ring-2 ring-card"
        />
      ))}
      {rest > 0 && (
        <span
          className="inline-grid shrink-0 place-items-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-card"
          style={{
            width: size,
            height: size,
            fontSize: Math.round(size * 0.4),
          }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}

/* ───────── 배지 3종: 상태 / 역할 / 권한 ───────── */

/* 상태 알약의 색: 의미별로 4가지 */
export type Tone = "gray" | "orange" | "green" | "blue";

const toneCls: Record<Tone, { pill: string; dot: string }> = {
  gray: { pill: "bg-muted text-foreground", dot: "bg-foreground/40" },
  orange: {
    pill: "bg-orange-100 text-orange-900 dark:bg-orange-400/15 dark:text-orange-200",
    dot: "bg-orange-500",
  },
  green: {
    pill: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200",
    dot: "bg-emerald-500",
  },
  blue: {
    pill: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
    dot: "bg-sky-500",
  },
};

/* 상태 이름(관리자가 바꿀 수 있음)에서 색을 고름. 모르는 이름은 회색 */
export function statusTone(label: string): Tone {
  if (/작업/.test(label)) return "orange";
  if (/완료|발매/.test(label)) return "green";
  if (/피칭/.test(label)) return "blue";
  return "gray";
}

/* 상태(구상, 작업 중 등): 점이 앞에 붙은 알약 */
export function StatusPill({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  const t = toneCls[tone];
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium " +
        t.pill
      }
    >
      <span className={"h-1.5 w-1.5 rounded-full " + t.dot} />
      {children}
    </span>
  );
}

/* 역할(리더 등): 배경 없이 작은 깃발 아이콘과 글자 */
export function RoleMark({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
      <Icon name="flag" size={12} />
      {children}
    </span>
  );
}

/* 권한(어드민 등): 인사말 옆에 두는 작은 칩 */
export function PermChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
      {children}
    </span>
  );
}

/* ───────── 빈 상태 한 줄 / 섹션 제목 / 숫자 타일 ───────── */

export function EmptyLine({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Icon name="checkCircle" size={16} />
      {children}
    </p>
  );
}

export function SectionHeading({
  icon,
  title,
  count,
  action,
}: {
  icon?: IconName;
  title: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        {icon && <Icon name={icon} size={17} className="text-muted-foreground" />}
        {title}
        {typeof count === "number" && count > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            {count}
          </span>
        )}
      </h2>
      {action}
    </div>
  );
}

export function StatTile({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="surface px-4 py-3.5">
      <div className="text-3xl font-bold tabular-nums tracking-tight">
        {value}
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

/* ───────── 버튼 모양: 주 버튼(채움) / 보조 버튼(또렷한 테두리) ───────── */

export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-point px-4 py-2 text-sm font-semibold text-point-foreground shadow-sm hover:opacity-90";

export const btnSecondary =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-foreground/25 px-4 py-2 text-sm font-medium text-foreground hover:bg-muted";

/* ───────── 카드 안 작은 주 버튼 ───────── */
export const btnPrimarySm =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-point px-3.5 py-1.5 text-sm font-semibold text-point-foreground hover:opacity-90 disabled:opacity-50";

/* ───────── 배지 두 종류 ─────────
   PointBadge: "내가 할 일이 있어요" (초대받음, 확인 N): 주황 채움
   NewBadge:   "새로 올라왔어요": 윤곽선만 */
export function PointBadge({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={
        "inline-flex shrink-0 items-center rounded-full bg-point px-2 py-0.5 text-xs font-semibold text-point-foreground " +
        className
      }
    >
      {children}
    </span>
  );
}

export function NewBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-point/60 px-2 py-0.5 text-xs font-semibold text-point-text">
      NEW
    </span>
  );
}

/* ───────── 카드 안 작은 보조 버튼 ───────── */
export const btnSecondarySm =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-foreground/25 px-3.5 py-1.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50";
