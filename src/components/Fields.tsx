import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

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

function placeHint(anchor: HTMLElement, pop: HTMLElement) {
  const pad = 8;
  const gap = 6;
  const trigger = anchor.getBoundingClientRect();
  pop.style.left = "0px";
  pop.style.top = "0px";
  const box = pop.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  let left = trigger.left;
  if (left + box.width > vw - pad) left = vw - pad - box.width;
  if (left < pad) left = pad;
  let top = trigger.bottom + gap;
  if (top + box.height > vh - pad) {
    const above = trigger.top - gap - box.height;
    top = above >= pad ? above : Math.max(pad, vh - pad - box.height);
  }
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

function useHintPopover(text: string) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const hideTimer = useRef<number>(0);
  const visible = pinned || hovered;

  const showHover = () => {
    window.clearTimeout(hideTimer.current);
    setHovered(true);
  };
  const hideHover = () => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setHovered(false), 80);
  };

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  useEffect(() => {
    if (!pinned) return;
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      if (wrapRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setPinned(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPinned(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [pinned]);

  useLayoutEffect(() => {
    if (!visible) return;
    const anchor = wrapRef.current;
    const pop = popRef.current;
    if (!anchor || !pop) return;
    placeHint(anchor, pop);
    const onMove = () => {
      if (wrapRef.current && popRef.current) placeHint(wrapRef.current, popRef.current);
    };
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [visible, text]);

  const popover = visible
    ? createPortal(
        <span
          className="help-pop open"
          role="tooltip"
          ref={popRef}
          onMouseEnter={showHover}
          onMouseLeave={hideHover}
        >
          {text}
        </span>,
        document.body,
      )
    : null;

  return { pinned, setPinned, wrapRef, showHover, hideHover, popover };
}

export function Help({ text }: { text: string }) {
  const hint = useHintPopover(text);
  return (
    <span
      className="help-wrap"
      ref={hint.wrapRef}
      onMouseEnter={hint.showHover}
      onMouseLeave={hint.hideHover}
      onFocus={hint.showHover}
      onBlur={hint.hideHover}
    >
      <button
        type="button"
        className="help"
        aria-expanded={hint.pinned}
        aria-label={text}
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          hint.setPinned((value) => !value);
        }}
      >
        <span className="help-mark">?</span>
      </button>
      {hint.popover}
    </span>
  );
}

export function HintLabel({ text, children }: { text: string; children: ReactNode }) {
  const hint = useHintPopover(text);
  return (
    <span
      className="help-wrap hint-label"
      ref={hint.wrapRef}
      onMouseEnter={hint.showHover}
      onMouseLeave={hint.hideHover}
      onFocus={hint.showHover}
      onBlur={hint.hideHover}
    >
      <button
        type="button"
        className="hint-label-btn"
        aria-expanded={hint.pinned}
        aria-label={text}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          hint.setPinned((value) => !value);
        }}
      >
        {children}
      </button>
      {hint.popover}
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
