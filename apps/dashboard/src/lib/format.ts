const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US");
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export const formatCompact = (n: number) => compact.format(n);
export const formatNumber = (n: number) => whole.format(n);
/** Some endpoints send a day as "YYYY-MM-DD", others as the UTC timestamp it starts at. */
const startOfDay = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00Z`);
/** A UTC day → "Nov 7". */
export const formatShortDay = (day: string) => shortDay.format(startOfDay(day));
/** A UTC day → "Fri, Nov 7". */
export const formatLongDay = (day: string) => longDay.format(startOfDay(day));
export const formatPercent = (ratio: number, digits = 1) => `${(ratio * 100).toFixed(digits)}%`;
/** Signed change, e.g. "+6.2%" / "−3.1%". */
export const formatChange = (ratio: number) => `${ratio >= 0 ? "+" : "−"}${Math.abs(ratio * 100).toFixed(1)}%`;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
export const formatUsd = (n: number) => usd.format(n);
const usdExact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
/** Down to a millionth of a dollar, for costs under a cent ("$0.001018"); whole cents stay "$0.01". */
export const formatUsdExact = (n: number) => usdExact.format(n);
const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
/** "3 min ago", "1 hour ago", "2 days ago". */
export function formatAgo(date: string | Date): string {
  // A device with a fast clock can report the future; that reads as "just now".
  const seconds = Math.min((new Date(date).getTime() - Date.now()) / 1000, 0);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86_400], ["hour", 3600], ["minute", 60]];
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit).replace(/minutes?/, "min");
  return "just now";
}
const hour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const longHour = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
/** ISO hour bucket (UTC) → "09:00". */
export const formatHour = (iso: string) => hour.format(new Date(iso));
/** ISO hour bucket (UTC) → "Mon, Nov 16, 09:00". */
export const formatLongHour = (iso: string) => longHour.format(new Date(iso));
/** Accounts only have an email, so people are shown by the part before the @. */
export const personName = (email: string) => email.split("@")[0] || email;
/** "Today", "Yesterday", then "Fri, Nov 7". In the reader's own time, or in UTC where the page says so. */
export function dayName(date: Date, utc = false, now = new Date()): string {
  const day = (d: Date) => (utc ? d.toISOString().slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  const key = day(date);
  if (key === day(now)) return "Today";
  const before = new Date(now);
  if (utc) before.setUTCDate(before.getUTCDate() - 1);
  else before.setDate(before.getDate() - 1);
  return key === day(before) ? "Yesterday" : formatLongDay(key);
}
/** Splits a list that is already in time order wherever the day changes. */
export function byDay<T>(items: T[], at: (item: T) => Date, utc = false): { day: string; items: T[] }[] {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = dayName(at(item), utc);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
const PLATFORMS: Record<string, string> = { ios: "iOS", android: "Android", web: "Web", macos: "macOS", windows: "Windows", linux: "Linux" };
/** SDKs send platforms in lower case ("ios"); anything unknown is shown as sent. */
export const platformName = (platform: string) => PLATFORMS[platform] ?? platform;
/** ClickHouse sends "YYYY-MM-DD hh:mm:ss.sss", always UTC. */
export const chDate = (s: string) => new Date(`${s.replace(" ", "T")}Z`);
/** "1 player", "1,204 players". `many` is for words that don't just take an s. */
export const formatCount = (n: number, one: string, many = `${one}s`) => `${whole.format(n)} ${n === 1 ? one : many}`;
/** "20 B", "1.4 KB", "3.2 MB". */
export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);
