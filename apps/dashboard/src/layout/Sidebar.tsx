import { Logo } from "../components/ui/index.ts";
import { useNavCounts } from "../features/issues/index.ts";
import { useEnvironment } from "../features/studio/index.ts";
import { MAIN_NAV, PLAYERS_NAV, RUN_NAV, type NavItem } from "./nav.ts";
import { GameSwitcher } from "./sidebar/GameSwitcher.tsx";
import { NavRow, type Counts } from "./sidebar/NavRow.tsx";
import { SidebarFooter } from "./sidebar/SidebarFooter.tsx";

type SectionProps = { label: string; title?: string; items: NavItem[]; counts: Counts | undefined };

function Section({ label, title, items, counts }: SectionProps) {
  return (
    <nav aria-label={label} className="flex flex-col gap-0.5">
      {title && <span className="px-2.5 pb-1.5 text-xs text-dim">{title}</span>}
      {items.map((item) => (
        <NavRow key={item.to} item={item} counts={counts} />
      ))}
    </nav>
  );
}

export function Sidebar() {
  const { selected } = useEnvironment();
  const counts = useNavCounts(selected?.env.id).data;
  return (
    <aside className="flex w-62 shrink-0 flex-col gap-6 overflow-y-auto p-3">
      <div className="flex flex-col gap-3">
        <div className="flex h-10 items-center px-2.5">
          <Logo height={18} className="text-fg" />
        </div>
        <GameSwitcher />
      </div>
      <Section label="Main" items={MAIN_NAV} counts={counts} />
      <Section label="Players" title="Players" items={PLAYERS_NAV} counts={counts} />
      <Section label="Run the game" title="Run the game" items={RUN_NAV} counts={counts} />
      <SidebarFooter />
    </aside>
  );
}
