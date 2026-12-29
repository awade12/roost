import type { MouseEvent } from "react";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { PageBarProvider } from "../components/page/PageBar.tsx";
import { SessionGate } from "../features/session/index.ts";
import { CreateOrg, useCurrentOrg } from "../features/studio/index.ts";
import { cn } from "../lib/cn.ts";
import { Header } from "./Header.tsx";
import { Sidebar } from "./Sidebar.tsx";
import { useSidebarOpen } from "./sidebar/use-sidebar-open.ts";

/** The sidebar over the page, for phones and narrow windows. */
function Drawer({ onClose }: { onClose: () => void }) {
  // Also closes for the page you are already on, where the address does not change.
  const closeOnLink = (e: MouseEvent) => e.target instanceof Element && e.target.closest("a") && onClose();
  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-30 bg-black/60" />
      <div role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} ref={focusOnOpen} onClick={closeOnLink} className="fixed inset-y-0 left-0 z-40 flex border-r border-border bg-bg outline-none">
        <Sidebar />
      </div>
    </>
  );
}

const focusOnOpen = (el: HTMLDivElement | null) => el?.focus();

function SignedIn() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const org = useCurrentOrg();
  const sidebar = useSidebarOpen(pathname);
  // Accepting an invite is how a new teammate gets a studio, so it can't require one.
  if (pathname.startsWith("/invite/")) return <Outlet />;
  // A user with no org names their studio first; every other page needs one.
  if (!org) return <CreateOrg />;
  return (
    <PageBarProvider>
      <div className={cn("flex h-dvh py-2 pr-2", (sidebar.narrow || !sidebar.open) && "pl-2")}>
        {sidebar.open && !sidebar.narrow && <Sidebar />}
        {sidebar.open && sidebar.narrow && <Drawer onClose={sidebar.close} />}
        <div inert={sidebar.open && sidebar.narrow} className="relative flex min-w-0 flex-1 flex-col overflow-clip rounded-[10px] border border-border bg-panel">
          <Header sidebarOpen={sidebar.open} onToggleSidebar={sidebar.toggle} />
          {/* The padding is the height of the top bar, which lies over the page. */}
          <main className="flex-1 scroll-pt-12 overflow-y-auto pt-12">
            <Outlet />
          </main>
        </div>
      </div>
    </PageBarProvider>
  );
}

/** Signed-in frame: sidebar, then the page in its own panel. */
export function AppShell() {
  return (
    <SessionGate>
      <SignedIn />
    </SessionGate>
  );
}
