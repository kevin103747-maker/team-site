import { Icon, btnPrimary } from "@/components/ui";

export function DraftBanner({
  onRestore,
  onDiscard,
  note,
}: {
  onRestore: () => void;
  onDiscard: () => void;
  note?: string;
}) {
  return (
    <div
      role="status"
      className="surface flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm"
    >
      <span className="flex items-center gap-2 font-medium">
        <Icon name="clock" size={16} />
        쓰던 내용이 있어요
      </span>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
      <span className="ml-auto flex items-center gap-3">
        <button
          type="button"
          onClick={onDiscard}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          지우기
        </button>
        <button type="button" onClick={onRestore} className={btnPrimary}>
          이어서 쓰기
        </button>
      </span>
    </div>
  );
}
