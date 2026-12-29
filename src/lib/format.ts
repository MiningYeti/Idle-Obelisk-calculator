export function fmt(n: number, d = 1): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
export function fmtShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 1000) return fmt(n, 0);
  if (a >= 100) return fmt(n, 1);
  return fmt(n, 2);
}
