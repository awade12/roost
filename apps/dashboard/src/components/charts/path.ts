export type XY = readonly [x: number, y: number];

/**
 * A smooth SVG path through every point that never bulges past them (monotone cubic,
 * Fritsch–Carlson), so the curve can't suggest a peak the data doesn't have.
 */
export function smoothPath(points: readonly XY[]): string {
  const [first, ...rest] = points;
  if (!first) return "";
  const slopes = rest.map(([x, y], i) => {
    const [px, py] = points[i] ?? first;
    return x === px ? 0 : (y - py) / (x - px);
  });
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined) return after ?? 0;
    if (after === undefined) return before;
    // Harmonic mean; flat wherever the line turns.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const n = (v: number) => v.toFixed(1);
  const curves = rest.map(([x, y], i) => {
    const [px, py] = points[i] ?? first;
    const third = (x - px) / 3;
    return `C${n(px + third)},${n(py + (tangents[i] ?? 0) * third)} ${n(x - third)},${n(y - (tangents[i + 1] ?? 0) * third)} ${n(x)},${n(y)}`;
  });
  return `M${n(first[0])},${n(first[1])}${curves.join("")}`;
}
