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
      <span className="field-label">
        {label}
        {hint ? <Help text={hint} /> : null}
      </span>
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
    </label>
  );
}

export function Toggle({
  label,
  value,
  onChange,
  hint,
  disabled,
  nested,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
  nested?: boolean;
}) {
  return (
    <label className={"toggle" + (nested ? " nested" : "") + (disabled ? " disabled" : "")}>
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint ? <Help text={hint} /> : null}
      </span>
    </label>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  hint?: string;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {hint ? <Help text={hint} /> : null}
      </span>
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

export function Segmented({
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
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={value === o.value ? "on" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Help({ text }: { text: string }) {
  return (
    <span className="help" title={text} aria-label={text}>
      ?
    </span>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="field-grid">{children}</div>;
}

export function ToggleRow({ children }: { children: ReactNode }) {
  return <div className="toggle-row">{children}</div>;
}

export function Accordion({
  title,
  summary,
  badge,
  children,
}: {
  title: string;
  summary?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="accordion">
      <summary>
        <span className="acc-title">{title}</span>
        {summary ? <span className="acc-summary">{summary}</span> : null}
        {badge ? <span className={"badge " + badge.toLowerCase()}>{badge}</span> : null}
      </summary>
      <div className="acc-body">{children}</div>
    </details>
  );
}

export function Section({
  heading,
  caption,
  children,
}: {
  heading: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <h2>{heading}</h2>
      {caption ? <p className="caption">{caption}</p> : null}
      {children}
    </section>
  );
}
