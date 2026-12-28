import { createClient } from "@/lib/supabase/server";
import { InlineAction } from "@/components/inline-action";
import {
  addAgreementAction,
  reviseAgreementAction,
  confirmAgreementAction,
} from "./agreement-actions";
import { HideButton, HiddenNotice, loadHidden } from "./hide-ui";
import { getInactiveIds } from "@/lib/inactive";
import { Avatar, Icon, StatusPill } from "@/components/ui";

const categories: { value: string; label: string }[] = [
  { value: "share", label: "지분·저작권 배분" },
  { value: "cost", label: "비용" },
  { value: "credit", label: "크레딧 표기" },
  { value: "pitch", label: "피칭 동의" },
  { value: "other", label: "기타" },
];

const categoryLabel = new Map(categories.map((c) => [c.value, c.label]));

type SnapshotEntry = { user_id: string; name: string };

type Agreement = {
  id: number;
  group_id: number;
  version_no: number;
  song_id: string;
  category: string;
  title: string;
  body: string;
  participants_snapshot: SnapshotEntry[] | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
};

type Confirm = {
  agreement_id: number;
  user_id: string;
  user_display_name: string;
  in_snapshot: boolean;
  confirmed_at: string;
};

type Member = { user_id: string; user_display_name: string };

const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-point px-3.5 py-1.5 text-sm font-semibold text-point-foreground hover:opacity-90 disabled:opacity-50";
const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const chipCls =
  "rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75";

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function snapshotNames(a: Agreement): string {
  const list = Array.isArray(a.participants_snapshot)
    ? a.participants_snapshot
    : [];
  return list.map((e) => e.name).join(", ");
}

function AgreementFields({ d }: { d?: Agreement }) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          분류 *
        </span>
        <select
          name="category"
          required
          defaultValue={d?.category ?? ""}
          className={inputCls}
        >
          <option value="" disabled>
            선택
          </option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          제목 *
        </span>
        <input
          name="title"
          required
          maxLength={200}
          defaultValue={d?.title ?? ""}
          className={inputCls}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">
          합의 내용 *
        </span>
        <textarea
          name="body"
          required
          rows={6}
          maxLength={5000}
          defaultValue={d?.body ?? ""}
          className={inputCls}
        />
      </label>
    </div>
  );
}

export async function AgreementSection({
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
        <h2 className="text-[15px] font-semibold">합의 기록</h2>
        <p className="text-sm text-muted-foreground">
          합의 기록은 이 곡의 참여자만 볼 수 있습니다.
        </p>
      </section>
    );
  }

  const [agreeRes, memberRes] = await Promise.all([
    supabase
      .from("song_agreements")
      .select("*")
      .eq("song_id", songId)
      .order("version_no", { ascending: false }),
    supabase
      .from("song_members")
      .select("user_id,user_display_name")
      .eq("song_id", songId)
      .eq("status", "active"),
  ]);

  const agreements = (agreeRes.data ?? []) as Agreement[];
  const inactiveIds = await getInactiveIds();
  const allActiveMembers = (memberRes.data ?? []) as Member[];
  const activeMembers = allActiveMembers.filter(
    (m) => !inactiveIds.has(m.user_id)
  );
  const excludedMembers = allActiveMembers.filter((m) =>
    inactiveIds.has(m.user_id)
  );

  let confirms: Confirm[] = [];
  if (agreements.length > 0) {
    const { data } = await supabase
      .from("song_agreement_confirms")
      .select("agreement_id,user_id,user_display_name,in_snapshot,confirmed_at")
      .in(
        "agreement_id",
        agreements.map((a) => a.id)
      );
    confirms = (data ?? []) as Confirm[];
  }
  const confirmsOf = (id: number) =>
    confirms
      .filter((c) => c.agreement_id === id)
      .sort((x, y) => x.confirmed_at.localeCompare(y.confirmed_at));

  const byGroup = new Map<number, Agreement[]>();
  for (const a of agreements) {
    const list = byGroup.get(a.group_id) ?? [];
    list.push(a);
    byGroup.set(a.group_id, list);
  }
  const groups = [...byGroup.entries()].sort((x, y) => x[0] - y[0]);
  const hidden = await loadHidden(songId);
  const hiddenOf = (gid: number) =>
    hidden.find((h) => h.rec_type === "agreement" && h.rec_group === gid);
  const shownGroupIds = new Set(groups.map(([gid]) => gid));
  const placeholders = hidden.filter(
    (h) => h.rec_type === "agreement" && !shownGroupIds.has(h.rec_group)
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          합의 기록
          {groups.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {groups.length}
            </span>
          )}
        </h2>
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          기록은 수정하거나 지울 수 없습니다. 고치려면 새 버전으로 남기고, 이전
          버전과 그 확인 기록은 이력으로 보존됩니다. 읽음이나 반응만으로는 동의로
          보지 않으며, &quot;이 내용에 동의합니다&quot; 버튼을 눌러야 기록됩니다.
          이 내역은 곡 참여자와 어드민만 볼 수 있습니다.
        </p>
      </div>

      {agreeRes.error && (
        <p className="text-sm text-red-600 dark:text-red-400">
          합의 기록을 불러오지 못했습니다.
        </p>
      )}

      {!agreeRes.error && groups.length === 0 && placeholders.length === 0 && (
        <div className="surface flex items-center gap-4 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <Icon name="file" size={20} />
          </span>
          <div>
            <p className="text-sm font-semibold">등록된 합의 없음</p>
            <p className="text-xs text-muted-foreground">
              지분, 비용, 크레딧 표기처럼 참여자끼리 정해 둘 내용이 생기면 아래
              &quot;합의 기록 추가&quot;로 남겨 주세요.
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
          const confirmedIds = new Set(latestConfirms.map((c) => c.user_id));
          const waiting = activeMembers.filter(
            (m) => !confirmedIds.has(m.user_id)
          );
          const allDone = activeMembers.length > 0 && waiting.length === 0;
          const excludedWaiting = excludedMembers.filter(
            (m) => !confirmedIds.has(m.user_id)
          );
          const mine = confirmedIds.has(userId);
          // 활동 중 참여자 중 동의한 사람 수 (진행 막대 표시에만 사용)
          const doneCount = activeMembers.length - waiting.length;
          const pct =
            activeMembers.length > 0
              ? Math.min(
                  100,
                  Math.round((doneCount / activeMembers.length) * 100)
                )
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

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span className={chipCls}>
                    {categoryLabel.get(latest.category) ?? latest.category}
                  </span>
                  <span className="text-base font-semibold">
                    {latest.title}
                  </span>
                  <span className={chipCls}>버전 {latest.version_no}</span>
                  {activeMembers.length > 0 && (
                    <StatusPill tone={allDone ? "green" : "orange"}>
                      {allDone ? "전원 동의" : "동의 대기"}
                    </StatusPill>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {latest.created_by_name} · {fmt(latest.created_at)} 기록 ·
                  작성 당시 참여자: {snapshotNames(latest) || "없음"}
                </span>
              </div>

              <p className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 px-4 py-3 text-sm leading-relaxed">
                {latest.body}
              </p>

              <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3">
                {activeMembers.length > 0 && (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`활동 중 참여자 ${activeMembers.length}명 중 ${doneCount}명 동의`}
                  >
                    <div
                      className={
                        "h-full rounded-full " +
                        (allDone ? "bg-emerald-500" : "bg-point")
                      }
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
                <p className="text-sm">
                  {allDone ? (
                    <span className="font-medium">
                      활동 중인 참여자 {activeMembers.length}명 전원 확인
                    </span>
                  ) : (
                    <span className="font-medium">
                      확인 대기 {waiting.length}명
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        ({waiting.map((m) => m.user_display_name).join(", ")})
                      </span>
                    </span>
                  )}
                </p>
                {excludedWaiting.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    비활성 상태라 확인 대상에서 제외되었습니다:{" "}
                    {excludedWaiting.map((m) => m.user_display_name).join(", ")}
                    . 다시 활동하면 확인 대기에 포함됩니다.
                  </p>
                )}
                {latestConfirms.length > 0 && (
                  <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                    {latestConfirms.map((c) => (
                      <li key={c.user_id} className="flex items-center gap-2">
                        <Avatar name={c.user_display_name} size={18} />
                        <span>
                          {c.user_display_name} · {fmt(c.confirmed_at)} 동의
                          {!c.in_snapshot && " (작성 이후 참여)"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {isParticipant && !mine && (
                  <InlineAction action={confirmAgreementAction}>
                    <input type="hidden" name="agreement" value={latest.id} />
                    <input type="hidden" name="song" value={songId} />
                    <button type="submit" className={primaryBtn}>
                      이 내용에 동의합니다
                    </button>
                  </InlineAction>
                )}
                {isParticipant && mine && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Icon name="check" size={13} />이 버전에 동의했습니다.
                  </p>
                )}
              </div>

              {isParticipant && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-foreground/80 hover:text-foreground">
                    새 버전으로 수정
                  </summary>
                  <InlineAction
                    action={reviseAgreementAction}
                    className="mt-3 flex flex-col gap-3 rounded-xl bg-muted/60 p-4"
                  >
                    <input type="hidden" name="prev" value={latest.id} />
                    <input type="hidden" name="song" value={songId} />
                    <AgreementFields d={latest} />
                    <p className="text-xs text-muted-foreground">
                      저장하면 새 버전이 추가되고, 동의는 0명부터 다시 받습니다.
                      이때의 참여자 명단이 새 버전에 저장됩니다.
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
                <HideButton type="agreement" group={gid} songId={songId} />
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
                            {fmt(v.created_at)} 기록 · 작성 당시 참여자:{" "}
                            {snapshotNames(v) || "없음"}
                          </p>
                          <p className="text-sm font-medium">
                            {categoryLabel.get(v.category) ?? v.category} ·{" "}
                            {v.title}
                          </p>
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                            {v.body}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            동의 {vc.length}명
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
            합의 기록 추가
          </summary>
          <InlineAction
            action={addAgreementAction}
            className="mt-4 flex flex-col gap-3"
          >
            <input type="hidden" name="song" value={songId} />
            <AgreementFields />
            <div>
              <button type="submit" className={primaryBtn}>
                기록 추가
              </button>
            </div>
          </InlineAction>
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">
          어드민은 열람만 할 수 있습니다. 기록과 동의는 곡 참여자만 합니다.
        </p>
      )}
    </section>
  );
}
