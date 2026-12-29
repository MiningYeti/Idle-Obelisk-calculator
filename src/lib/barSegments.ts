export const MIN_SEGMENT_PX = 4;

/** Pixel widths for stacked bar segments. Nonzero shares stay at least minPx when the bar is wide enough, taking the extra from the largest segment. Overall length stays barPx. */
export function segmentWidths(shares: number[], barPx: number, minPx = MIN_SEGMENT_PX): number[] {
  const values = shares.map((share) => Math.abs(share));
  const total = values.reduce((sum, value) => sum + value, 0);
  if (values.length === 0 || !(barPx > 0) || !(total > 0)) return values.map(() => 0);

  const widths = values.map((value) => (value / total) * barPx);
  const visible = widths.filter((width) => width > 0).length;
  if (visible === 0 || barPx + 1e-9 < visible * minPx) return widths;

  let deficit = 0;
  for (let i = 0; i < widths.length; i++) {
    if (widths[i] > 0 && widths[i] < minPx) {
      deficit += minPx - widths[i];
      widths[i] = minPx;
    }
  }

  while (deficit > 1e-6) {
    let largest = -1;
    for (let i = 0; i < widths.length; i++) {
      if (widths[i] <= minPx + 1e-6) continue;
      if (largest < 0 || widths[i] > widths[largest]) largest = i;
    }
    if (largest < 0) break;
    const give = Math.min(deficit, widths[largest] - minPx);
    widths[largest] -= give;
    deficit -= give;
  }

  const sum = widths.reduce((acc, width) => acc + width, 0);
  if (Math.abs(sum - barPx) > 1e-6) {
    let largest = 0;
    for (let i = 1; i < widths.length; i++) if (widths[i] > widths[largest]) largest = i;
    widths[largest] += barPx - sum;
  }
  return widths;
}
