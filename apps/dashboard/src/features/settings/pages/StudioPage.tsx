import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button, ErrorNote, Input, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { formatCount } from "../../../lib/format.ts";
import { useCurrentOrg, useGames } from "../../studio/index.ts";
import { useRenameStudio } from "../api/use-studio-settings.ts";

export function StudioPage() {
  const org = useCurrentOrg();
  if (!org) return null; // OrgGate guarantees an org; this only satisfies the types.
  return <Studio orgId={org.id} name={org.name} isOwner={org.role === "owner"} />;
}

function Studio({ orgId, name: saved, isOwner }: { orgId: string; name: string; isOwner: boolean }) {
  const [name, setName] = useState(saved);
  const rename = useRenameStudio(orgId);
  const games = useGames(orgId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    rename.mutate(name.trim());
  };
  return (
    <>
      <SettingsGroup title="Studio">
        <form onSubmit={submit}>
          <SettingRow label="Name" description="Shown in invites and alert emails.">
            <Input className="w-56" aria-label="Studio name" value={name} disabled={!isOwner} onChange={(e) => setName(e.target.value)} />
            {isOwner && <Button disabled={!name.trim() || name.trim() === saved || rename.isPending}>{rename.isPending ? "Saving…" : "Rename"}</Button>}
          </SettingRow>
          {rename.error && <ErrorNote error={rename.error} className="px-4 pb-3" />}
        </form>
      </SettingsGroup>
      <SettingsGroup title="Games" description="Each has its own switches, issue settings and AI limits.">
        {games.isPending && <p className="px-4 py-3 text-muted">Loading…</p>}
        {games.isError && <ErrorNote error={games.error} onRetry={() => void games.refetch()} className="px-4 py-3" />}
        {games.data?.length === 0 && (
          <p className="px-4 py-3 text-muted">
            No games yet.{" "}
            <Link to="/settings/games" className="font-medium text-soft hover:text-fg">
              Create one
            </Link>
          </p>
        )}
        {games.data?.map((game) => (
          <Link
            key={game.id}
            to="/settings/games/$gameId"
            params={{ gameId: game.id }}
            className="flex h-11 items-center justify-between gap-4 px-4 outline-none first:rounded-t-[9px] last:rounded-b-[9px] hover:bg-hover focus-visible:bg-hover"
          >
            <span className="truncate font-medium">{game.name}</span>
            <span className="shrink-0 text-muted">{formatCount(game.environments.length, "environment")}</span>
          </Link>
        ))}
      </SettingsGroup>
      <p className="text-muted">Email and who may sign up are set on the server itself, in its environment.</p>
    </>
  );
}
