import { cn } from "../../../lib/cn.ts";

type Props<T extends string | number> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Separate rounded choices above a list, e.g. Open / Fixed / Ignored. */
export function Pills<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-7 rounded-full border border-edge px-3 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-muted/60",
            o.value === value ? "bg-edge text-fg" : "text-soft hover:bg-hover hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Small segmented control, e.g. a 7d / 30d / 90d range. */
export function Segmented<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-8 w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-md border border-border p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          // Not a submit button: Segmented is often used inside forms.
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-full shrink-0 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-muted/60",
            o.value === value ? "bg-edge text-fg" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
