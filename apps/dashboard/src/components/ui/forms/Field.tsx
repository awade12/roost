import type { ReactNode } from "react";
import { cn } from "../../../lib/cn.ts";

type Props = { label: string; hint?: ReactNode; error?: string | null | undefined; className?: string; children: ReactNode; /** For buttons, menus and sets of choices: a <label> would press the first one when its text is clicked. */ group?: boolean };

/** Label + control + hint (or error). Wrapping in <label> ties the text to the control. */
export function Field({ label, hint, error, className, children, group }: Props) {
  const body = (
    <>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint && <span className="text-xs text-muted">{hint}</span>}
    </>
  );
  const look = cn("flex min-w-0 flex-col gap-1.5", className);
  if (group) {
    return (
      <div role="group" aria-label={label} className={look}>
        {body}
      </div>
    );
  }
  return <label className={look}>{body}</label>;
}
