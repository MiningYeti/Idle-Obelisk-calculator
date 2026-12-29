import { useEffect, useRef, useState, type ReactNode } from "react";

export function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const [raw, setRaw] = useState<string>(String(Math.round(value * 10000) / 10000));
  const last = useRef<number>(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setRaw(String(Math.round(value * 10000) / 10000));
    }
  }, [value]);
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={raw}
        onChange={(e) => {
          const v = e.target.value;
          setRaw(v);
          const n = Number(v.replace(",", "."));
          if (v.trim() !== "" && Number.isFinite(n)) {
            last.current = n;
            onChange(n);
          }
        }}
      />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="field-grid">{children}</div>;
}

export function ToggleRow({ children }: { children: ReactNode }) {
  return <div className="toggle-row">{children}</div>;
}

export function Section({
  heading,
  caption,
  children,
  collapsible,
  defaultOpen = true,
}: {
  heading: string;
  caption?: string;
  children: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card">
      {collapsible ? (
        <button type="button" className="section-toggle" onClick={() => setOpen((v) => !v)}>
          <h2>{heading}</h2>
          <span>{open ? "Hide" : "Show"}</span>
        </button>
      ) : (
        <h2>{heading}</h2>
      )}
      {caption ? <p className="caption">{caption}</p> : null}
      {(!collapsible || open) ? children : null}
    </section>
  );
}
