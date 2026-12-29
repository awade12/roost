/** A "nice" step (1, 2 or 5 × 10^n) so axis labels read as round numbers. */
function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / magnitude;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * magnitude;
}

/** Y-axis ticks from 0 in at most `most` equal round steps covering `max`. Small counts get fewer, so there's never half a player. */
export function yTicks(max: number, most = 3): number[] {
  const intervals = Math.min(most, Math.max(Math.ceil(max), 1));
  const step = niceStep(max / intervals);
  return Array.from({ length: intervals + 1 }, (_, i) => i * step);
}

/** Indexes for about `count` x-axis labels, all the same distance apart, plus the last one. */
export function xLabelIndexes(length: number, count = 5): number[] {
  if (length <= count) return Array.from({ length }, (_, i) => i);
  const last = length - 1;
  const step = Math.round(last / (count - 1));
  const even = Array.from({ length: Math.ceil(last / step) }, (_, i) => i * step);
  // One right before the last would run into it.
  return [...even.filter((i) => last - i >= step * 0.6), last];
}

/** About how wide our 12px chart text is. SVG can't measure it before drawing, so this leans wide. */
const CHAR_WIDTH = 6.5;
const GAP = 8;
type Anchor = "start" | "middle" | "end";

/** Where a label begins and ends, in pixels. */
export function labelSpan(text: string, x: number, anchor: Anchor): [number, number] {
  const width = text.length * CHAR_WIDTH;
  const from = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
  return [from, from + width];
}

/** Whether two labels would touch, or come too close to read apart. */
export function labelsCollide(a: [number, number], b: [number, number]): boolean {
  return a[0] < b[1] + GAP && b[0] < a[1] + GAP;
}

/** Shortens a label to the space it has, and moves its centre so it stays between `left` and `right`. */
export function fitLabel(text: string, x: number, left: number, right: number): { text: string; x: number } {
  const most = Math.max(Math.floor((right - left) / CHAR_WIDTH), 1);
  const short = text.length > most ? `${text.slice(0, most - 1)}…` : text;
  const half = (short.length * CHAR_WIDTH) / 2;
  return { text: short, x: Math.min(Math.max(x, left + half), right - half) };
}
