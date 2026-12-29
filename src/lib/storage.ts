import { SITE_DEFAULTS, type Inputs } from "./gems";

export const STORE_KEY = "iom-gems-calculator:v1";

export type StoredReport = { found: string[]; missing: string[]; notes: string[]; version?: string };
export type Stored = { inputs: Inputs; savedAt?: string; version?: string; report?: StoredReport | null };

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function mergeInputs(base: Inputs, patch: unknown): Inputs {
  const out: Inputs = { ...base };
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return out;
  const values = patch as Record<string, unknown>;
  for (const key of Object.keys(SITE_DEFAULTS) as (keyof Inputs)[]) {
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
    const v = values[key];
    const expected = typeof SITE_DEFAULTS[key];
    if (typeof v !== expected) continue;
    if (typeof v === "number" && !isFiniteNumber(v)) continue;
    if (key === "bomb_cycle" && v !== "early" && v !== "late") continue;
    (out as unknown as Record<string, unknown>)[key] = v;
  }
  out.bear_on_fueled_cost = out.bomb_bear_fueled;
  if (out.frogger_fueled) out.frogger_on = true;
  return out;
}

export function loadStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && v.inputs && typeof v.inputs === "object") {
      const report = v.report && typeof v.report === "object"
        ? {
            found: Array.isArray(v.report.found) ? v.report.found.filter((x: unknown) => typeof x === "string") : [],
            missing: Array.isArray(v.report.missing) ? v.report.missing.filter((x: unknown) => typeof x === "string") : [],
            notes: Array.isArray(v.report.notes) ? v.report.notes.filter((x: unknown) => typeof x === "string") : [],
            version: typeof v.report.version === "string" ? v.report.version : undefined,
          }
        : null;
      return { inputs: mergeInputs(SITE_DEFAULTS, v.inputs), savedAt: v.savedAt, version: v.version, report };
    }
  } catch { /* storage unavailable */ }
  return null;
}

export function saveStored(inputs: Inputs, version?: string, report?: StoredReport | null): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify({ inputs, version, report: report ?? null, savedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }
}
