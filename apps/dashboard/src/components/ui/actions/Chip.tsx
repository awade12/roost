import { cn } from "../../../lib/cn.ts";

/** One of several choices that can be on together. Wrap a set in <Field group>. */
export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex h-7 max-w-full items-center gap-1.5 rounded-full border border-edge px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-muted/60",
        on ? "bg-edge text-fg" : "text-muted hover:text-fg",
      )}
    >
      {on && (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
      <span className="truncate">{children}</span>
    </button>
  );
}
