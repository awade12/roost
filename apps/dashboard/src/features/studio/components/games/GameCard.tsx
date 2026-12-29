import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button, ConfirmDialog, ErrorNote, SettingsGroup } from "../../../../components/ui/index.ts";
import { formatAgo } from "../../../../lib/format.ts";
import type { Environment, Game } from "../../api/use-games.ts";
import { useCreateKey, useRevokeKey } from "../../api/use-studio-mutations.ts";
import { NewKeyDialog } from "./NewKeyDialog.tsx";

type Role = "owner" | "dev" | "viewer";
type NewKey = { raw: string; kind: "client" | "server" };

// Production first: it's the one people look for.
const envOrder = (env: Environment) => (env.name === "production" ? 0 : 1);

type KeyInfo = Environment["keys"][number];

function KeyRow({ keyInfo, canRevoke, onRevoke }: { keyInfo: KeyInfo; canRevoke: boolean; onRevoke: () => void }) {
  return (
    <li className="flex h-9 items-center gap-3">
      <span className="w-12 shrink-0 text-muted">{keyInfo.kind === "client" ? "Client" : "Server"}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-xs">{keyInfo.prefix}…</code>
      <span className="shrink-0 text-dim max-sm:hidden">Made {formatAgo(keyInfo.createdAt)}</span>
      {canRevoke && (
        <Button variant="quietDanger" size="sm" className="-mr-2" onClick={onRevoke}>
          Revoke
        </Button>
      )}
    </li>
  );
}

function EnvironmentKeys({ orgId, env, role, onCreated }: { orgId: string; env: Environment; role: Role; onCreated: (k: NewKey) => void }) {
  const createKey = useCreateKey(orgId);
  const revoke = useRevokeKey(orgId);
  const [revoking, setRevoking] = useState<{ id: string; prefix: string } | null>(null);
  const make = (kind: "client" | "server") =>
    createKey.mutate({ environmentId: env.id, kind }, { onSuccess: (key) => onCreated({ raw: key.raw, kind }) });
  const error = createKey.error ?? revoke.error;

  return (
    <div className="flex flex-col gap-1 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="font-medium">{env.name}</h3>
        {role !== "viewer" && (
          <div className="-mr-2 flex max-sm:-ml-2">
            <Button variant="ghost" size="sm" disabled={createKey.isPending} onClick={() => make("client")}>
              New client key
            </Button>
            {role === "owner" && (
              <Button variant="ghost" size="sm" disabled={createKey.isPending} onClick={() => make("server")}>
                New server key
              </Button>
            )}
          </div>
        )}
      </div>
      {env.keys.length === 0 ? (
        <p className="text-muted">No keys yet. The game needs a client key to send anything.</p>
      ) : (
        <ul>
          {env.keys.map((key) => (
            <KeyRow key={key.id} keyInfo={key} canRevoke={role !== "viewer"} onRevoke={() => setRevoking(key)} />
          ))}
        </ul>
      )}
      {error && <ErrorNote error={error} />}
      <ConfirmDialog
        open={revoking !== null}
        title="Revoke this key?"
        description={
          <>
            <code className="font-mono text-xs text-fg">{revoking?.prefix}…</code> stops working immediately. Games still using it
            can't send data until they ship a new key.
          </>
        }
        confirmLabel="Revoke key"
        tone="danger"
        pending={revoke.isPending}
        onCancel={() => setRevoking(null)}
        onConfirm={() => revoking && revoke.mutate(revoking.id, { onSettled: () => setRevoking(null) })}
      />
    </div>
  );
}

const action = "flex h-7 items-center rounded-md px-2 font-medium text-muted outline-none hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60";

export function GameCard({ orgId, game, role }: { orgId: string; game: Game; role: Role }) {
  const [newKey, setNewKey] = useState<NewKey | null>(null);
  return (
    <SettingsGroup
      title={game.name}
      action={
        <div className="-mr-2 flex max-sm:-ml-2 min-[1180px]:mr-0 min-[1180px]:-ml-2">
          <Link to="/settings/games/$gameId" params={{ gameId: game.id }} search={{ setup: true }} className={action}>
            Set up in your game
          </Link>
          <Link to="/settings/games/$gameId" params={{ gameId: game.id }} className={action}>
            Settings
          </Link>
        </div>
      }
    >
      {[...game.environments]
        .sort((a, b) => envOrder(a) - envOrder(b))
        .map((env) => (
          <EnvironmentKeys key={env.id} orgId={orgId} env={env} role={role} onCreated={setNewKey} />
        ))}
      {newKey && <NewKeyDialog rawKey={newKey.raw} kind={newKey.kind} onClose={() => setNewKey(null)} />}
    </SettingsGroup>
  );
}
