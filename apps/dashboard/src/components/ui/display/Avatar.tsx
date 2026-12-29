import { cn } from "../../../lib/cn.ts";

const TINTS = ["#3f7f73", "#7a5ca8", "#5e7f3a", "#a8613c", "#3f6ea3", "#9b4b6d"];

/** A steady color for a name, so the same person or game always looks the same. */
export function tint(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length] ?? "#3f7f73";
}

/** First letter on a color. Without a name: a dashed ring, for "no one". */
export function Avatar({ name, className }: { name: string | undefined; className?: string }) {
  if (!name) return <span aria-hidden className={cn("size-5 shrink-0 rounded-full border border-dashed border-faint", className)} />;
  return (
    <span
      aria-hidden
      className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] leading-3 font-semibold text-white uppercase", className)}
      // The color depends on the name, so it can't be a static class.
      style={{ backgroundColor: tint(name) }}
    >
      {name.charAt(0)}
    </span>
  );
}
