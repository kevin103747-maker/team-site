import { createClient } from "@/lib/supabase/server";
import { InlineAction } from "@/components/inline-action";
import {
  addSampleAction,
  reviseSampleAction,
  confirmSampleAction,
} from "./sample-actions";
import { HideButton, HiddenNotice, loadHidden } from "./hide-ui";
import { getInactiveIds } from "@/lib/inactive";
import { Icon, StatusPill } from "@/components/ui";

type Option = {
  id: number;
  label: string;
  is_active: boolean;
  sort_order: number;
  category: string;
  requires_tool: boolean;
};

type Sample = {
  id: number;
  group_id: number;
  version_no: number;
  song_id: string;
  source_name: string;
  sample_type_id: number;
  provider: string | null;
  license_type_id: number;
  terms_url: string | null;
  license_checked_on: string | null;
  proof_location: string | null;
  ai_tool: string | null;
  used_at: string | null;
  usage_id: number;
  song_version: string | null;
  note: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
};

type Confirm = {
  sample_id: number;
  user_id: string;
  user_display_name: string;
  confirmed_at: string;
};

const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-point px-3.5 py-1.5 text-sm font-semibold text-point-foreground hover:opacity-90 disabled:opacity-50";
const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const versionCls =
  "rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75";

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function SampleFields({ options, d }: { options: Option[]; d?: Sample }) {
  const pick = (cat: string, current?: number) =>
    options.filter(
      (o) => o.category === cat && (o.is_active || o.id === current)
    );
  const types = pick("sample_type", d?.sample_type_id);
  const licenses = pick("license_type", d?.license_type_id);
  const usages = pick("sample_usage", d?.usage_id);
  const needTool = options
    .filter((o) => o.category === "sample_type" && o.requires_tool)
    .map((o) => o.label);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="소스 이름 (팩·파일명) *">
        <input
          name="source_name"
          required
          maxLength={200}
          defaultValue={d?.source_name ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="소재 종류 *">
        <select
          name="sample_type_id"
          required
          defaultValue={d ? String(d.sample_type_id) : ""}
          className={inputCls}
        >
          <option value="" disabled>
            선택
          </option>
          {types.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={
          needTool.length > 0
            ? `AI 도구명 (${needTool.join(", ")} 선택 시 필수)`
            : "AI 도구명"
        }
      >
        <input
          name="ai_tool"
          maxLength={200}
          defaultValue={d?.ai_tool ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="제공처·제작자">
        <input
          name="provider"
          maxLength={200}
          defaultValue={d?.provider ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="라이선스 유형 *">
        <select
          name="license_type_id"
          required
          defaultValue={d ? String(d.license_type_id) : ""}
          className={inputCls}
        >
          <option value="" disabled>
            선택
          </option>
          {licenses.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="약관 링크 (http:// 또는 https://)">
        <input
          name="terms_url"
          maxLength={500}
          defaultValue={d?.terms_url ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="약관 확인일">
        <input
          name="checked_on"
          type="date"
          defaultValue={d?.license_checked_on ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="증빙 위치 (영수증·약관 PDF 보관 위치)">
        <input
          name="proof"
          maxLength={500}
          defaultValue={d?.proof_location ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="사용 위치 (트랙·구간)">
        <input
          name="used_at"
          maxLength={300}
          defaultValue={d?.used_at ?? ""}
          className={inputCls}
        />
      </Field>
      <Field label="사용 방식 *">
        <select
          name="usage_id"
          required
          defaultValue={d ? String(d.usage_id) : ""}
          className={inputCls}
        >
          <option value="" disabled>
            선택
          </option>
          {usages.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="반영 버전 (예: v02)">
        <input
          name="song_version"
          maxLength={200}
          defaultValue={d?.song_version ?? ""}
          className={inputCls}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="메모">
          <textarea
            name="note"
            rows={2}
            maxLength={1000}
            defaultValue={d?.note ?? ""}
            className={inputCls}
          />
        </Field>
      </div>
    </div>
  );
}

function SampleDetails({
  s,
  names,
}: {
  s: Sample;
  names: Map<number, string>;
}) {
  const label = (id: number) => names.get(id) ?? "(삭제된 항목)";
  const rows: [string, React.ReactNode][] = [
    ["소재 종류", label(s.sample_type_id)],
    ["AI 도구", s.ai_tool],
    ["제공처", s.provider],
    [
      "라이선스",
      <>
        {label(s.license_type_id)}
        {s.license_checked_on && ` · 확인일 ${s.license_checked_on}`}
        {s.terms_url && /^https?:\/\//i.test(s.terms_url) && (
          <>
            {" · "}
            <a
              href={s.terms_url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              약관 링크
            </a>
          </>
        )}
      </>,
    ],
    ["증빙 위치", s.proof_location],
    ["사용 위치", s.used_at],
    ["사용 방식", label(s.usage_id)],
    ["반영 버전", s.song_version],
    ["메모", s.note],
  ];
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[7rem_1fr]">
      {rows
        .filter(([, v]) => v !== null && v !== "")
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap break-words">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

export async function SampleSection({
  songId,
  userId,
}: {
  songId: string;
  userId: string;
}) {
  const supabase = await createClient();

  const [partRes, ownerRes] = await Promise.all([
    supabase.rpc("is_song_participant", { p_song: songId }),
    supabase.rpc("is_owner"),
  ]);
  const isParticipant = partRes.data === true;
  const isOwner = ownerRes.data === true;

  if (!isParticipant && !isOwner) {
    return (
      <section className="surface flex flex-col gap-2 p-5">
        <h2 className="text-[15px] font-semibold">사용 샘플</h2>
        <p className="text-sm text-muted-foreground">
          사용 샘플 내역은 이 곡의 참여자만 볼 수 있습니다.
        </p>
      </section>
    );
  }

  const [optRes, sampleRes, memberRes] = await Promise.all([
    supabase
      .from("config_options")
      .select("id,label,is_active,sort_order,category,requires_tool")
      .in("category", ["sample_type", "license_type", "sample_usage"])
      .order("sort_order"),
    supabase
      .from("song_samples")
      .select("*")
      .eq("song_id", songId)
      .order("version_no", { ascending: false }),
    supabase
      .from("song_members")
      .select("user_id,user_display_name")
      .eq("song_id", songId)
      .eq("status", "active"),
  ]);

  const options = (optRes.data ?? []) as Option[];
  const samples = (sampleRes.data ?? []) as Sample[];
  const inactiveIds = await getInactiveIds();
  const memberList = (memberRes.data ?? []) as {
    user_id: string;
    user_display_name: string;
  }[];
  const activeCount = memberList.filter(
    (m) => !inactiveIds.has(m.user_id)
  ).length;
  const activeIds = new Set(
    memberList.filter((m) => !inactiveIds.has(m.user_id)).map((m) => m.user_id)
  );
  const excludedNames = memberList
    .filter((m) => inactiveIds.has(m.user_id))
    .map((m) => m.user_display_name);
  const names = new Map<number, string>(options.map((o) => [o.id, o.label]));

  let confirms: Confirm[] = [];
  if (samples.length > 0) {
    const { data } = await supabase
      .from("song_sample_confirms")
      .select("sample_id,user_id,user_display_name,confirmed_at")
      .in(
        "sample_id",
        samples.map((s) => s.id)
      );
    confirms = (data ?? []) as Confirm[];
  }
  const confirmsOf = (id: number) => confirms.filter((c) => c.sample_id === id);

  const byGroup = new Map<number, Sample[]>();
  for (const s of samples) {
    const list = byGroup.get(s.group_id) ?? [];
    list.push(s);
    byGroup.set(s.group_id, list);
  }
  const groups = [...byGroup.entries()].sort((a, b) => a[0] - b[0]);
  const hidden = await loadHidden(songId);
  const hiddenOf = (gid: number) =>
    hidden.find((h) => h.rec_type === "sample" && h.rec_group === gid);
  const shownGroupIds = new Set(groups.map(([gid]) => gid));
  const placeholders = hidden.filter(
    (h) => h.rec_type === "sample" && !shownGroupIds.has(h.rec_group)
  );
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          사용 샘플
          {groups.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {groups.length}
            </span>
          )}
        </h2>
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          기록은 수정하거나 지울 수 없습니다. 고치려면 새 버전으로 남기고, 이전
          버전은 이력으로 보존됩니다. 기록이 없으면 샘플 없음으로 봅니다. 이
          내역은 곡 참여자와 어드민만 볼 수 있습니다.
        </p>
      </div>

      {sampleRes.error && (
        <p className="text-sm text-red-600 dark:text-red-400">
          샘플 기록을 불러오지 못했습니다.
        </p>
      )}

      {!sampleRes.error && groups.length === 0 && placeholders.length === 0 && (
        <div className="surface flex items-center gap-4 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <Icon name="note" size={20} />
          </span>
          <div>
            <p className="text-sm font-semibold">등록된 샘플 없음</p>
            <p className="text-xs text-muted-foreground">
              외부 샘플이나 AI 생성 소재를 쓰지 않았다면 기록하지 않아도 됩니다.
              기록이 없으면 샘플 없음으로 봅니다.
            </p>
          </div>
        </div>
      )}

      {placeholders.map((h) => (
        <HiddenNotice
          key={h.rec_group}
          rec={h}
          userId={userId}
          isOwner={isOwner}
          songId={songId}
          withContent={false}
        />
      ))}
      <ul className="flex flex-col gap-4">
        {groups.map(([gid, versions]) => {
          const latest = versions[0];
          const older = versions.slice(1);
          const latestConfirms = confirmsOf(latest.id);
          const mine = latestConfirms.some((c) => c.user_id === userId);
          // 활동 중인 참여자 중 확인한 사람 수 (진행 막대와 알약 표시에만 사용)
          const activeConfirmed = latestConfirms.filter((c) =>
            activeIds.has(c.user_id)
          ).length;
          const allConfirmed = activeCount > 0 && activeConfirmed >= activeCount;
          const pct =
            activeCount > 0
              ? Math.min(100, Math.round((activeConfirmed / activeCount) * 100))
              : 0;

          return (
            <li key={gid} className="surface flex flex-col gap-4 p-5">
              {hiddenOf(gid) && (
                <HiddenNotice
                  rec={hiddenOf(gid)!}
                  userId={userId}
                  isOwner={isOwner}
                  songId={songId}
                  withContent
                />
              )}
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span className="text-base font-semibold">
                    {latest.source_name}
                  </span>
                  <span className={versionCls}>버전 {latest.version_no}</span>
                  {activeCount > 0 && (
                    <StatusPill tone={allConfirmed ? "green" : "orange"}>
                      {allConfirmed ? "전원 확인" : "확인 대기"}
                    </StatusPill>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {latest.created_by_name} · {fmt(latest.created_at)} 기록
                </span>
              </div>

              <SampleDetails s={latest} names={names} />

              <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3">
                {activeCount > 0 && (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`활동 중 참여자 ${activeCount}명 중 ${activeConfirmed}명 확인`}
                  >
                    <div
                      className={
                        "h-full rounded-full " +
                        (allConfirmed ? "bg-emerald-500" : "bg-point")
                      }
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
                <p className="text-sm">
                  &quot;사실과 다르지 않음&quot; 확인 {latestConfirms.length}명
                  <span className="text-muted-foreground">
                    {" "}
                    (활동 중 참여자 {activeCount}명
                    {excludedNames.length > 0 &&
                      ` · 비활성 제외: ${excludedNames.join(", ")}`}
                    )
                  </span>
                  {latestConfirms.length > 0 && (
                    <span className="text-muted-foreground">
                      {" · "}
                      {latestConfirms.map((c) => c.user_display_name).join(", ")}
                    </span>
                  )}
                </p>

                {isParticipant && !mine && (
                  <InlineAction action={confirmSampleAction}>
                    <input type="hidden" name="sample" value={latest.id} />
                    <input type="hidden" name="song" value={songId} />
                    <button type="submit" className={primaryBtn}>
                      사실과 다르지 않음을 확인합니다
                    </button>
                  </InlineAction>
                )}
                {isParticipant && mine && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Icon name="check" size={13} />이 버전을 확인했습니다.
                  </p>
                )}
              </div>

              {isParticipant && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-foreground/80 hover:text-foreground">
                    새 버전으로 수정
                  </summary>
                  <InlineAction
                    action={reviseSampleAction}
                    className="mt-3 flex flex-col gap-3 rounded-xl bg-muted/60 p-4"
                  >
                    <input type="hidden" name="prev" value={latest.id} />
                    <input type="hidden" name="song" value={songId} />
                    <SampleFields options={options} d={latest} />
                    <p className="text-xs text-muted-foreground">
                      저장하면 새 버전이 추가되고, 확인은 0명부터 다시 받습니다.
                    </p>
                    <div>
                      <button type="submit" className={primaryBtn}>
                        새 버전으로 저장
                      </button>
                    </div>
                  </InlineAction>
                </details>
              )}

              {!hiddenOf(gid) && (
                <HideButton type="sample" group={gid} songId={songId} />
              )}
              {older.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                    이전 버전 {older.length}개
                  </summary>
                  <ul className="mt-2 flex flex-col gap-3">
                    {older.map((v) => {
                      const vc = confirmsOf(v.id);
                      return (
                        <li
                          key={v.id}
                          className="flex flex-col gap-2 rounded-xl bg-muted/60 p-4"
                        >
                          <p className="text-xs text-muted-foreground">
                            버전 {v.version_no} · {v.created_by_name} ·{" "}
                            {fmt(v.created_at)} 기록
                          </p>
                          <p className="text-sm font-medium">{v.source_name}</p>
                          <SampleDetails s={v} names={names} />
                          <p className="text-xs text-muted-foreground">
                            확인 {vc.length}명
                            {vc.length > 0 &&
                              ` · ${vc
                                .map((c) => c.user_display_name)
                                .join(", ")}`}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      {isParticipant ? (
        <details className="surface p-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <Icon name="plus" size={16} />
            샘플 기록 추가
          </summary>
          <InlineAction
            action={addSampleAction}
            className="mt-4 flex flex-col gap-3"
          >
            <input type="hidden" name="song" value={songId} />
            <SampleFields options={options} />
            <div>
              <button type="submit" className={primaryBtn}>
                기록 추가
              </button>
            </div>
          </InlineAction>
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">
          어드민은 열람만 할 수 있습니다. 기록과 확인은 곡 참여자만 합니다.
        </p>
      )}
    </section>
  );
}
