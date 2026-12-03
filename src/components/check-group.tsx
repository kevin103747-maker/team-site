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
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {options.map((o) => (
        <label key={o.id} className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            name={name}
            value={String(o.id)}
            defaultChecked={checked.includes(String(o.id))}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
