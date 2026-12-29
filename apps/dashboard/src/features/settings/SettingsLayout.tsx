import { Link, Outlet } from "@tanstack/react-router";

const TABS = [
  { to: "/settings", label: "Studio", exact: true },
  { to: "/settings/members", label: "People", exact: false },
  { to: "/settings/games", label: "Games and keys", exact: false },
  { to: "/settings/integrations", label: "Integrations", exact: false },
] as const;

/** Settings shell: tabs that look like the filters above a list, and the selected page below. */
export function SettingsLayout() {
  return (
    <div className="flex flex-col">
      <nav className="flex flex-wrap gap-1.5 px-5 pt-1 pb-3" aria-label="Settings">
        {TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.exact }}
            className="flex h-7 items-center rounded-full border border-edge px-3 font-medium text-soft transition-colors outline-none hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60"
            activeProps={{ className: "bg-edge !text-fg" }}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="flex w-full max-w-3xl flex-col gap-10 px-5 pt-5 pb-12 min-[1180px]:max-w-[1240px] min-[1180px]:gap-12">
        <Outlet />
      </div>
    </div>
  );
}
