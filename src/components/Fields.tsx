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

export function BoostDot({ color, label }: { color: string; label: string }) {
  return <span className="boost-dot" style={{ background: color }} title={label} aria-hidden="true" />;
}

export function Toggle({
  label,
  value,
  onChange,
  hint,
  disabled,
  nested,
  boostColor,
  boostLabel,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
  nested?: boolean;
  boostColor?: string;
  boostLabel?: string;
}) {
  return (
    <label
      className={"toggle" + (nested ? " nested" : "") + (disabled ? " disabled" : "") + (boostColor ? " boosted" : "")}
      style={boostColor ? { borderLeftColor: boostColor } : undefined}
    >
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {boostColor ? <BoostDot color={boostColor} label={boostLabel ?? label} /> : null}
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

export function CompactNumber({
  label,
  value,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  disabled?: boolean;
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
    <label className="compact-row">
      <span className="compact-label">
        {label}
        {hint ? <Help text={hint} /> : null}
      </span>
      <input
        className="compact-num"
        type="text"
        inputMode="decimal"
        value={raw}
        disabled={disabled}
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

export function CompactSelect({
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
    <label className="compact-row">
      <span className="compact-label">
        {label}
        {hint ? <Help text={hint} /> : null}
      </span>
      <select className="compact-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Help({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const fitPopover = () => {
    const pop = popRef.current;
    if (!pop) return;
    pop.style.left = "0px";
    const rect = pop.getBoundingClientRect();
    const pad = 8;
    const width = document.documentElement.clientWidth;
    let shift = 0;
    if (rect.width === 0) return;
    if (rect.right > width - pad) shift = width - pad - rect.right;
    if (rect.left + shift < pad) shift = pad - rect.left;
    pop.style.left = `${shift}px`;
  };

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(fitPopover);
    return () => cancelAnimationFrame(frame);
  }, [open, text]);

  return (
    <span className="help-wrap" ref={wrapRef} onMouseEnter={fitPopover} onFocus={fitPopover}>
      <button
        type="button"
        className="help"
        aria-expanded={open}
        aria-label={text}
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <span className="help-mark">?</span>
      </button>
      <span className={"help-pop" + (open ? " open" : "")} role="tooltip" ref={popRef}>
        {text}
      </span>
    </span>
  );
}

export function HintLabel({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const fitPopover = () => {
    const pop = popRef.current;
    if (!pop) return;
    pop.style.left = "0px";
    const rect = pop.getBoundingClientRect();
    const pad = 8;
    const width = document.documentElement.clientWidth;
    let shift = 0;
    if (rect.width === 0) return;
    if (rect.right > width - pad) shift = width - pad - rect.right;
    if (rect.left + shift < pad) shift = pad - rect.left;
    pop.style.left = `${shift}px`;
  };

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(fitPopover);
    return () => cancelAnimationFrame(frame);
  }, [open, text]);

  return (
    <span className="help-wrap hint-label" ref={wrapRef} onMouseEnter={fitPopover} onFocus={fitPopover}>
      <button
        type="button"
        className="hint-label-btn"
        aria-expanded={open}
        aria-label={text}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        {children}
      </button>
      <span className={"help-pop" + (open ? " open" : "")} role="tooltip" ref={popRef}>
        {text}
      </span>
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
  defaultOpen,
  children,
}: {
  title: string;
  summary?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="accordion" open={defaultOpen || undefined}>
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
