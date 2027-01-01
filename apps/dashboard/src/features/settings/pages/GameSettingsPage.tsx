import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageBar } from "../../../components/page/PageBar.tsx";
import { Button, EmptyState, ErrorNote } from "../../../components/ui/index.ts";
import { LimitsForm } from "../../ai/index.ts";
import { SetupDialog } from "../../setup/index.ts";
import { useCurrentOrg, useGames, type Game } from "../../studio/index.ts";
import { useGameSettings } from "../api/use-game-settings.ts";
import { DebugFiles } from "../components/DebugFiles.tsx";
import { GameApiForm } from "../components/GameApiForm.tsx";
import { GameGeneral } from "../components/GameGeneral.tsx";
import { PlayerDataCard } from "../components/PlayerDataCard.tsx";

type Org = NonNullable<ReturnType<typeof useCurrentOrg>>;

function GameSettings({ org, game, openSetup }: { org: Org; game: Game; openSetup: boolean }) {
  const settings = useGameSettings(game.id);
  const [setup, setSetup] = useState(openSetup);
  const canEdit = org.role !== "viewer";
  const crumb = (
    <>
      <span aria-hidden className="text-faint">
        /
      </span>
      <span className="truncate font-medium">{game.name}</span>
    </>
  );
  const actions = (
    <Button variant="primary" size="bar" onClick={() => setSetup(true)}>
      Set up in your game
    </Button>
  );
  return (
    <>
      <PageBar crumb={crumb} actions={actions} />
      {setup && <SetupDialog orgId={org.id} game={game} onClose={() => setSetup(false)} />}
      <GameGeneral key={game.name} game={game} canEdit={canEdit} />
      {settings.isPending && <p className="text-muted">Loading…</p>}
      {settings.isError && <ErrorNote error={settings.error} onRetry={() => void settings.refetch()} />}
      {/* Keyed on the saved values so the forms reset after a save elsewhere. */}
      {settings.data && <GameApiForm key={JSON.stringify(settings.data.settings)} gameId={game.id} data={settings.data} />}
      {settings.data && <LimitsForm key={JSON.stringify(settings.data.ai)} gameId={game.id} limits={settings.data.ai} isOwner={org.role === "owner"} />}
      <PlayerDataCard gameId={game.id} />
      <DebugFiles gameId={game.id} canEdit={canEdit} />
      <p className="text-muted">
        Who gets told about crashes in this game is set under{" "}
        <Link to="/alerts" className="font-medium text-soft hover:text-fg">
          Alerts
        </Link>
      </p>
    </>
  );
}

/** Everything tunable for one game: name, environments, API, issues, AI limits, debug files. */
export function GameSettingsPage({ gameId, openSetup = false }: { gameId: string; openSetup?: boolean }) {
  const org = useCurrentOrg();
  const games = useGames(org?.id ?? "");
  const game = games.data?.find((g) => g.id === gameId);
  if (!org || games.isPending) return <p className="text-muted">Loading…</p>;
  if (games.isError) return <ErrorNote error={games.error} onRetry={() => void games.refetch()} />;
  if (!game) {
    return (
      <EmptyState title="This game can't be opened">
        <p>It may have been deleted, or you don't have access.</p>
        <Link to="/settings/games" className="mt-2 inline-block font-medium text-soft hover:text-fg">
          All games
        </Link>
      </EmptyState>
    );
  }
  return <GameSettings key={game.id} org={org} game={game} openSetup={openSetup} />;
}
