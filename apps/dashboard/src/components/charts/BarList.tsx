import { cn } from "../../lib/cn.ts";

type Item = { name: string; value: number; shown: string };

/** Named amounts with a bar each. `of` is what a full bar means; without it, the biggest one. */
export function BarList({ items, of, compact }: { items: Item[]; of?: number; compact?: boolean }) {
  const full = Math.max(of ?? Math.max(...items.map((i) => i.value), 0), 1);
  return (
    <ul className="flex flex-col">
      {items.map((i) => (
        <li key={i.name} className={cn("flex items-center", compact ? "h-6 gap-2.5" : "h-8 gap-3")}>
          <span className={cn("shrink-0 truncate", compact ? "w-20 text-soft" : "w-32")} title={i.name}>
            {i.name || "Not sent"}
          </span>
          <span className="flex flex-1">
            <span className="h-1.5 min-w-1.5 rounded-full bg-faint" style={{ width: `${(i.value / full) * 100}%` }} />
          </span>
          <span className={cn("shrink-0 text-right", compact ? "w-10 text-muted" : "w-14")}>{i.shown}</span>
        </li>
      ))}
    </ul>
  );
}
