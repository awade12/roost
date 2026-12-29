import { Link } from "@tanstack/react-router";
import type { NavItem } from "../nav.ts";

export type Counts = { issues: { new: number; regressed: number }; reports: { open: number } };

function Badge({ item, counts }: { item: NavItem; counts: Counts | undefined }) {
  if (!counts || !item.badge) return null;
  if (item.badge === "reports") {
    return counts.reports.open > 0 ? <span className="text-xs text-dim">{counts.reports.open}</span> : null;
  }
  const { new: fresh, regressed } = counts.issues;
  if (fresh + regressed === 0) return null;
  return (
    <span className="text-xs text-danger" title={`${regressed} came back, ${fresh} new this week`}>
      {fresh + regressed}
    </span>
  );
}

export function NavRow({ item, counts }: { item: NavItem; counts?: Counts | undefined }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === "/", includeSearch: false }}
      className="flex h-8 items-center gap-2.5 rounded-[7px] px-2.5 font-medium text-soft outline-none transition-colors hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60 [&>svg]:text-dim"
      activeProps={{ className: "bg-hover !text-fg [&>svg]:!text-fg" }}
    >
      <Icon />
      <span className="flex-1 truncate">{item.label}</span>
      <Badge item={item} counts={counts} />
    </Link>
  );
}
