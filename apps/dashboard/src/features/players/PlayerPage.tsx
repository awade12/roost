import { Link } from "@tanstack/react-router";
import { AreaChart } from "../../components/charts/AreaChart.tsx";
import { Block } from "../../components/page/Block.tsx";
import { CantOpen, Loading, NoGame, Page, PageTitle } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Stat, Stats } from "../../components/page/Stats.tsx";
import { CopyButton } from "../../components/ui/index.ts";
import { chDate, formatAgo, formatNumber, platformName } from "../../lib/format.ts";
import { useEnvironment } from "../studio/index.ts";
import { usePlayer, type PlayerData } from "./api/use-players.ts";
import { PlayerCrashes, PlayerReports, TopEvents } from "./components/PlayerLists.tsx";

/** The last n UTC days as "YYYY-MM-DD", oldest first, today last. */
const lastDays = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));

function TopBar({ playerId }: { playerId: string }) {
  const actions = (
    <>
      <CopyButton text={playerId} label="Copy ID" size="bar" className="max-sm:hidden" />
      <Link to="/events" search={{ player: playerId }} className="flex h-[30px] items-center rounded-md bg-fg px-3 font-medium text-bg outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-muted/60">
        See every event
      </Link>
    </>
  );
  return <PageBar actions={actions} />;
}

function Player({ data }: { data: PlayerData }) {
  const { profile: p, reports } = data;
  const byDay = new Map(p.daily.map((d) => [d.day, d.events]));
  return (
    <Page>
      <PageTitle title={p.playerId}>
        First played {formatAgo(chDate(p.firstSeen))}, last seen {formatAgo(chDate(p.lastSeen))}
      </PageTitle>
      <Stats>
        <Stat label="Days played" value={formatNumber(p.daysActive)} />
        <Stat label="Sessions" value={formatNumber(p.sessions)} />
        <Stat label="Events" value={formatNumber(p.events)} />
        <Stat label="Plays on" value={platformName(p.platform)} note={`version ${p.build}`} />
      </Stats>
      <div className="grid gap-x-14 gap-y-10 min-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,392px)]">
        <Block title="Events each day">
          <AreaChart data={lastDays(30).map((day) => ({ day, value: byDay.get(day) ?? 0 }))} label="Events" partialLast bars height={200} />
        </Block>
        <TopEvents events={p.topEvents} />
        <PlayerCrashes crashes={p.crashes} />
        <PlayerReports reports={reports} />
      </div>
    </Page>
  );
}

/** One player's history in the selected environment. */
export function PlayerPage({ playerId }: { playerId: string }) {
  const { selected, games } = useEnvironment();
  const player = usePlayer(selected?.env.id ?? "", playerId);
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>Everyone who plays your game shows up here.</NoGame>;
  if (player.isPending) return <Loading />;
  if (!player.data) {
    return (
      <CantOpen
        title="This player can't be opened"
        why={`No one with this ID has played ${selected.game.name} in ${selected.env.name}. They may be in another environment.`}
        error={player.error}
        onRetry={() => void player.refetch()}
        back={{ to: "/players", label: "All players" }}
      />
    );
  }
  return (
    <>
      <TopBar playerId={playerId} />
      <Player data={player.data} />
    </>
  );
}
