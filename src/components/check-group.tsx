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
          <span className="inline-block rounded-full border border-border bg-background px-3.5 py-1.5 text-sm text-muted-foreground transition hover:border-foreground/40 hover:text-foreground peer-checked:border-point peer-checked:bg-point/20 peer-checked:font-medium peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}
