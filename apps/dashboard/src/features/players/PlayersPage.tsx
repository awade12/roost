import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ListHeading } from "../../components/page/Block.tsx";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { EmptyState, ErrorNote, Input } from "../../components/ui/index.ts";
import { cn } from "../../lib/cn.ts";
import { chDate, formatAgo, formatCount, formatNumber, platformName } from "../../lib/format.ts";
import { useEnvironment } from "../studio/index.ts";
import { usePlayers, type PlayerSummary } from "./api/use-players.ts";

const cell = "hidden shrink-0 truncate sm:block";

function Row({ player: p }: { player: PlayerSummary }) {
  const on = `${platformName(p.last_platform)}, version ${p.last_build}`;
  return (
    <li>
      <Link to="/players/$playerId" params={{ playerId: p.player_id }} className="flex h-14 items-center gap-4 px-5 outline-none hover:bg-hover/60 focus-visible:bg-hover sm:h-10">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium" title={p.player_id}>
            {p.player_id}
          </span>
          <span className="truncate text-muted sm:hidden">
            {on}, {formatCount(Number(p.sessions), "session")}
          </span>
        </span>
        <span className={cn(cell, "w-24 text-soft max-lg:hidden")}>{platformName(p.last_platform)}</span>
        <span className={cn(cell, "w-24 text-muted max-lg:hidden")} title={p.last_build}>
          {p.last_build}
        </span>
        <span className={cn(cell, "w-20 text-right")}>{formatNumber(Number(p.sessions))}</span>
        <span className={cn(cell, "w-20 text-right")}>{formatNumber(Number(p.events))}</span>
        <span className="w-24 shrink-0 text-right text-dim">{formatAgo(chDate(p.last_seen))}</span>
      </Link>
    </li>
  );
}

const Columns = () => (
  <>
    <span className={cn(cell, "w-24 max-lg:hidden")}>Plays on</span>
    <span className={cn(cell, "w-24 max-lg:hidden")}>Version</span>
    <span className={cn(cell, "w-20 text-right")}>Sessions</span>
    <span className={cn(cell, "w-20 text-right")}>Events</span>
    <span className="w-24 text-right">Last seen</span>
  </>
);

function Players({ environmentId }: { environmentId: string }) {
  const [q, setQ] = useState("");
  const players = usePlayers(environmentId, q.trim());
  return (
    <div className="flex flex-col pb-6">
      <div className="px-5 pt-1 pb-3">
        <Input autoFocus size="sm" className="h-8 w-full max-w-md" placeholder="Player ID, or part of one" aria-label="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {players.isPending && <p className="px-5 py-3 text-muted">Loading…</p>}
      {players.isError && <ErrorNote error={players.error} onRetry={() => void players.refetch()} className="px-5 py-3" />}
      {players.data?.length === 0 && (
        <EmptyState title={q.trim() ? "No player with that ID" : "No players yet"}>
          {q.trim() ? "Only players seen in the last 30 days are listed." : "Everyone who plays shows up here, with what they did, their crashes and what they wrote."}
        </EmptyState>
      )}
      {players.data && players.data.length > 0 && (
        <section>
          <ListHeading title={q.trim() ? "Matching players" : "Played most recently"} columns={<Columns />} />
          <ul>
            {players.data.map((p) => (
              <Row key={p.player_id} player={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Find a player by ID; without a search, whoever played most recently. */
export function PlayersPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>Everyone who plays your game shows up here.</NoGame>;
  return <Players key={selected.env.id} environmentId={selected.env.id} />;
}
