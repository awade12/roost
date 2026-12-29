import { useEffect, useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "roost:sidebar";
/** Below this there's no room for the sidebar beside the page, so it slides over it instead. */
const narrowScreen = window.matchMedia("(max-width: 859px)");

function subscribe(onChange: () => void) {
  narrowScreen.addEventListener("change", onChange);
  return () => narrowScreen.removeEventListener("change", onChange);
}

function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "closed";
  } catch {
    return true;
  }
}

/**
 * Whether the sidebar shows. On wide screens the choice is remembered in this browser; on
 * narrow ones it starts closed and closes again when you go to a page.
 */
export function useSidebarOpen(pathname: string) {
  const narrow = useSyncExternalStore(subscribe, () => narrowScreen.matches);
  const [pinned, setPinned] = useState(read);
  // The page the drawer was opened on: going anywhere else closes it.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const open = narrow ? drawerOn === pathname : pinned;
  const close = () => setDrawerOn(null);

  useEffect(() => {
    if (!narrow || !open) return;
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOn(null);
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [narrow, open]);

  const toggle = () => {
    if (narrow) return setDrawerOn(open ? null : pathname);
    setPinned(!pinned);
    try {
      localStorage.setItem(STORAGE_KEY, pinned ? "closed" : "open");
    } catch {
      // Storage blocked: the choice still holds for this tab.
    }
  };
  return { open, narrow, toggle, close };
}
