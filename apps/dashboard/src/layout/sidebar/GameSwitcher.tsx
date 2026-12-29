import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { tint } from "../../components/ui/index.ts";
import { cn } from "../../lib/cn.ts";
import {
  selectEnvironment,
  useEnvironment,
  type Environment,
  type Game,
} from "../../features/studio/index.ts";

const ENV_ORDER = ["production", "staging", "development"];
const rank = (e: Environment) =>
  ENV_ORDER.includes(e.name) ? ENV_ORDER.indexOf(e.name) : ENV_ORDER.length;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join("")
    .toUpperCase();

function Tile({ name, small }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center font-semibold text-white", small ? "size-5 rounded-[5px] text-[9px]" : "size-7 rounded-[7px] text-[11px]")}
      // The color depends on the game's name, so it can't be a static class.
      style={{ backgroundColor: tint(name) }}
    >
      {initials(name)}
    </span>
  );
}

const Chevron = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="shrink-0 text-muted"
  >
    <path d="M3.5 4.5L6 2l2.5 2.5M3.5 7.5L6 10l2.5-2.5" />
  </svg>
);

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
);

/** Switching game lands on its production environment, the one people look at most. */
function pickGame(game: Game) {
  const env = [...game.environments].sort((a, b) => rank(a) - rank(b))[0];
  if (env) selectEnvironment(env.id);
}

const option =
  "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left outline-none hover:bg-hover focus-visible:bg-hover aria-selected:font-medium";

const DETAIL_SECTIONS = ["/issues", "/reports", "/players"] as const;

type MenuProps = { games: Game[]; selected: { game: Game; env: Environment }; onClose: () => void };

function GameMenu({ games, selected, onClose }: MenuProps) {
  const envs = [...selected.game.environments].sort((a, b) => rank(a) - rank(b));
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const choose = (action: () => void) => () => {
    // One issue, report or player belongs to the game you're leaving: go up to its list first.
    const section = DETAIL_SECTIONS.find((to) => pathname.startsWith(`${to}/`));
    if (section) void navigate({ to: section });
    action();
    onClose();
  };
  return (
    <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-lg border border-edge bg-raised p-1 shadow-xl shadow-black/40">
      <div role="listbox" aria-label="Games" className="max-h-72 overflow-y-auto">
        {games.map((g) => (
          <button key={g.id} type="button" role="option" aria-selected={g.id === selected.game.id} onClick={choose(() => pickGame(g))} className={option}>
            <Tile name={g.name} small />
            <span className="min-w-0 flex-1 truncate">{g.name}</span>
            {g.id === selected.game.id && <Check />}
          </button>
        ))}
      </div>
      <p className="mt-1 border-t border-border px-2 pt-2.5 pb-1 text-xs text-dim">Show data from</p>
      <div role="listbox" aria-label="Environment">
        {envs.map((e) => (
          <button key={e.id} type="button" role="option" aria-selected={e.id === selected.env.id} onClick={choose(() => selectEnvironment(e.id))} className={option}>
            <span className="min-w-0 flex-1 truncate capitalize">{e.name}</span>
            {e.id === selected.env.id && <Check />}
          </button>
        ))}
      </div>
      <Link to="/settings/games" onClick={onClose} className="mt-1 block border-t border-border px-2 pt-2 pb-1.5 text-muted hover:text-fg">
        Manage games
      </Link>
    </div>
  );
}

/** Which game and environment every page shows: one menu for both. */
export function GameSwitcher() {
  const { games, selected } = useEnvironment();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  if (!games.data || !selected) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-muted/60"
      >
        <Tile name={selected.game.name} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{selected.game.name}</span>
          <span className="truncate text-xs leading-4 text-dim capitalize">{selected.env.name}</span>
        </span>
        <Chevron />
      </button>
      {open && <GameMenu games={games.data} selected={selected} onClose={() => setOpen(false)} />}
    </div>
  );
}
