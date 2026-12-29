import { SignOutIcon } from "../../components/icons/nav-icons.tsx";
import { useMe, useSignOut } from "../../features/session/index.ts";
import { SETTINGS_ITEM } from "../nav.ts";
import { NavRow } from "./NavRow.tsx";

/** Settings, and signing out. The tooltip says which account is signed in. */
export function SidebarFooter() {
  const me = useMe();
  const signOut = useSignOut();
  const label = `Sign out ${me.data?.email ?? ""}`.trim();
  return (
    <div className="mt-auto flex items-center gap-1 [&>a]:flex-1">
      <NavRow item={SETTINGS_ITEM} />
      <button
        type="button"
        className="flex size-8 shrink-0 items-center justify-center rounded-[7px] text-dim outline-none transition-colors hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60 disabled:opacity-50"
        title={label}
        aria-label={label}
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <SignOutIcon />
      </button>
    </div>
  );
}
