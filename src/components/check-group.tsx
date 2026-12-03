export function CheckGroup({
  name,
  options,
  checked = [],
}: {
  name: string;
  options: { id: number; label: string }[];
  checked?: string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.id} className="cursor-pointer">
          <input
            type="checkbox"
            name={name}
            value={String(o.id)}
            defaultChecked={checked.includes(String(o.id))}
            className="peer sr-only"
          />
          <span className="inline-block rounded-full border border-border px-3 py-1 text-sm text-muted-foreground transition hover:opacity-80 peer-checked:border-accent peer-checked:bg-accent peer-checked:font-medium peer-checked:text-accent-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}
