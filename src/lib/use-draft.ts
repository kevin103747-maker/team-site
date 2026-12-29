"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import {
  clearDraft,
  formToValues,
  hasContent,
  parseDraft,
  pickKept,
  readDraftText,
  writeDraft,
  type DraftValues,
} from "@/lib/draft";

const SAVE_DELAY_MS = 400;
const noSubscribe = () => () => {};

// storageKey가 null이면(수정 화면 등) 아무 일도 하지 않습니다.
export function useDraft(
  storageKey: string | null,
  keep: (name: string) => boolean
) {
  // 화면이 열릴 때 저장된 것이 있는지 읽습니다. 서버 화면에서는 항상 "없음"입니다.
  const raw = useSyncExternalStore(
    noSubscribe,
    () => (storageKey ? readDraftText(storageKey) : ""),
    () => ""
  );
  const [handled, setHandled] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const saved = useMemo(
    () => (!handled && raw ? parseDraft(raw) : null),
    [handled, raw]
  );

  const persist = useCallback(
    (values: DraftValues) => {
      if (!storageKey) return;
      const kept = pickKept(values, keep);
      if (hasContent(kept)) writeDraft(storageKey, kept);
      else clearDraft(storageKey);
    },
    [storageKey, keep]
  );

  // 저장 대상 칸을 고칠 때만 반응합니다. (리드 선택 같은 칸은 무시)
  const onFormChange = useCallback(
    (event: ChangeEvent<HTMLFormElement>) => {
      if (!storageKey) return;
      const name = (event.target as unknown as { name?: string }).name;
      if (!name || !keep(name)) return;
      const form = event.currentTarget;
      setHandled(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => persist(formToValues(form)),
        SAVE_DELAY_MS
      );
    },
    [storageKey, keep, persist]
  );

  // 지우기·취소·등록 누를 때
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    if (storageKey) clearDraft(storageKey);
    setHandled(true);
  }, [storageKey]);

  // 이어서 쓰기
  const restore = useCallback((): DraftValues | null => {
    setHandled(true);
    return saved;
  }, [saved]);

  return { offer: saved !== null, restore, discard, onFormChange, persist };
}
