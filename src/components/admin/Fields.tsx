/** Labelled form controls for the admin. Server components; values are defaults. */
const box = "w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-[15px] text-ink";

type Base = { name: string; label: string; hint?: string; required?: boolean };

function Wrap({ label, hint, children, htmlFor }: { label: string; hint?: string; children: React.ReactNode; htmlFor: string }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={htmlFor} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Text({ name, label, hint, required, value, type = "text", placeholder }: Base & { value?: string | number | null; type?: string; placeholder?: string }) {
  return (
    <Wrap label={label} hint={hint} htmlFor={name}>
      <input id={name} name={name} type={type} required={required} defaultValue={value ?? ""} placeholder={placeholder} className={box} />
    </Wrap>
  );
}

export function Area({ name, label, hint, required, value, rows = 4 }: Base & { value?: string | null; rows?: number }) {
  return (
    <Wrap label={label} hint={hint} htmlFor={name}>
      <textarea id={name} name={name} rows={rows} required={required} defaultValue={value ?? ""} className={box} />
    </Wrap>
  );
}

export function Select({
  name,
  label,
  hint,
  value,
  options,
  groups = [],
}: Base & { value?: string | null; options: [string, string][]; groups?: { label: string; options: [string, string][] }[] }) {
  const item = ([v, l]: [string, string]) => (
    <option key={v} value={v}>
      {l}
    </option>
  );
  return (
    <Wrap label={label} hint={hint} htmlFor={name}>
      <select id={name} name={name} defaultValue={value ?? options[0]?.[0]} className={box}>
        {options.map(item)}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map(item)}
          </optgroup>
        ))}
      </select>
    </Wrap>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

export function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-[var(--radius-card)] bg-paper p-5">
      <legend className="float-left mb-1 font-display text-xl">{legend}</legend>
      {children}
    </fieldset>
  );
}

export const statusOptions: [string, string][] = [
  ["draft", "Concept (niet zichtbaar)"],
  ["published", "Gepubliceerd"],
  ["archived", "Gearchiveerd"],
];

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: "bg-[#dff3d8] text-[#2f6b1f]",
    draft: "bg-sand text-orange-ink",
    archived: "bg-[#eee] text-muted",
    scheduled: "bg-lilac text-lilac-ink",
  };
  const labels: Record<string, string> = { published: "Gepubliceerd", draft: "Concept", archived: "Gearchiveerd", scheduled: "Gepland" };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${styles[status] ?? ""}`}>{labels[status] ?? status}</span>;
}
