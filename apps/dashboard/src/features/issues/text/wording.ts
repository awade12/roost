/** How long before the crash something happened: "6.1s before", "12 min before", "2 days before". */
export function beforeText(ms: number): string {
  const seconds = Math.max(ms / 1000, 0);
  if (seconds < 60) return `${seconds.toFixed(1)}s before`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min before`;
  const [n, unit] = seconds < 86_400 ? [Math.floor(seconds / 3600), "hour"] : [Math.floor(seconds / 86_400), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} before`;
}

/** "1 crash", "50 crashes"; caught errors and messages are counted as "once", "20 times". */
export function timesText(kind: string, count: number, shown: string): string {
  if (kind === "crash") return `${shown} ${count === 1 ? "crash" : "crashes"}`;
  return count === 1 ? "once" : `${shown} times`;
}
