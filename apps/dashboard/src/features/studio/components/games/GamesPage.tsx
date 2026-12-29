import { useState } from "react";
import { PageBar } from "../../../../components/page/PageBar.tsx";
import { Button, Dialog, EmptyState, ErrorNote } from "../../../../components/ui/index.ts";
import { useCurrentOrg } from "../../api/use-current-org.ts";
import { useGames } from "../../api/use-games.ts";
import { CreateGameForm } from "./CreateGameForm.tsx";
import { GameCard } from "./GameCard.tsx";

export function GamesPage() {
  const org = useCurrentOrg();
  if (!org) return null; // OrgGate guarantees an org; this only satisfies the types.
  return <Games orgId={org.id} role={org.role} />;
}

function Games({ orgId, role }: { orgId: string; role: "owner" | "dev" | "viewer" }) {
  const games = useGames(orgId);
  const [adding, setAdding] = useState(false);
  const canEdit = role !== "viewer";
  if (games.isPending) return <p className="text-muted">Loading…</p>;
  if (!games.data) return <ErrorNote error={games.error} onRetry={() => void games.refetch()} />;
  if (games.data.length === 0) {
    return (
      <EmptyState title="No games yet">
        <p>{canEdit ? "Name your first game to get its keys." : "Ask an owner to create one."}</p>
        {canEdit && (
          <div className="mt-4 text-left">
            <CreateGameForm orgId={orgId} />
          </div>
        )}
      </EmptyState>
    );
  }
  return (
    <>
      {canEdit && (
        <PageBar
          actions={
            <Button variant="primary" size="bar" onClick={() => setAdding(true)}>
              New game
            </Button>
          }
        />
      )}
      <Dialog open={adding} onClose={() => setAdding(false)} title="New game" description="It starts with a production and a development environment, each with its own keys." size="sm">
        <CreateGameForm orgId={orgId} onDone={() => setAdding(false)} />
      </Dialog>
      {games.data.map((game) => (
        <GameCard key={game.id} orgId={orgId} game={game} role={role} />
      ))}
    </>
  );
}
