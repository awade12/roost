import { Link, useRouterState } from "@tanstack/react-router";
import { SidebarIcon } from "../components/icons/nav-icons.tsx";
import { PageBarSlots } from "../components/page/PageBar.tsx";
import { ALL_NAV } from "./nav.ts";

type Props = { sidebarOpen: boolean; onToggleSidebar: () => void };

/** Top bar of the page: sidebar toggle, section name, then whatever the page adds. The page scrolls under it, blurred. */
export function Header({ sidebarOpen, onToggleSidebar }: Props) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Exact match, or the section a nested page belongs to (e.g. /issues/123 → Issues).
  const page = ALL_NAV.find((item) => item.to === pathname || (item.to !== "/" && pathname.startsWith(`${item.to}/`)));
  return (
    <header className="group absolute inset-x-0 top-0 z-20 flex h-12 items-center gap-2 bg-panel/50 pr-3 pl-3.5 backdrop-blur-md">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-expanded={sidebarOpen}
        aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        className="flex size-7 items-center justify-center rounded-md text-dim outline-none transition-colors hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60"
      >
        <SidebarIcon />
      </button>
      {page && (
        <Link to={page.to} className="font-medium group-has-[[data-crumb]>*]:text-muted hover:text-fg">
          {page.label}
        </Link>
      )}
      <PageBarSlots />
    </header>
  );
}
