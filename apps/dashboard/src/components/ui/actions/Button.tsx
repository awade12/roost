import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../../lib/cn.ts";

type Variant = "primary" | "secondary" | "ghost" | "quietDanger" | "danger";
type Size = "sm" | "bar" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-fg text-bg font-medium hover:bg-white",
  secondary: "border border-border text-fg hover:bg-hover",
  ghost: "text-muted hover:text-fg hover:bg-hover",
  // Looks like ghost until the pointer is on it: for "Remove" and "Delete" beside every row.
  quietDanger: "text-muted hover:text-danger hover:bg-hover",
  danger: "bg-danger text-white font-medium hover:bg-danger/85",
};

/** sm sits in rows, bar in the page's top bar, lg beside a text field. */
const sizes: Record<Size, string> = { sm: "h-7 px-2 font-medium", bar: "h-[30px] px-3 font-medium", md: "h-8 px-3", lg: "h-9 px-3" };

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-muted/60 disabled:pointer-events-none disabled:opacity-50",
        sizes[size],
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
