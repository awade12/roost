import { useState, type FormEvent } from "react";
import { Button, ErrorNote, Input, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import type { Game } from "../../studio/index.ts";
import { useAddEnvironment, useRenameGame } from "../api/use-game-settings.ts";

/** Name and environments. Devs and owners can change these. */
export function GameGeneral({ game, canEdit }: { game: Game; canEdit: boolean }) {
  const [name, setName] = useState(game.name);
  const [env, setEnv] = useState("");
  const rename = useRenameGame(game.id);
  const addEnv = useAddEnvironment(game.id);
  const submitName = (e: FormEvent) => {
    e.preventDefault();
    rename.mutate(name.trim());
  };
  const submitEnv = (e: FormEvent) => {
    e.preventDefault();
    addEnv.mutate(env.trim(), { onSuccess: () => setEnv("") });
  };

  return (
    <SettingsGroup title="General">
      <form onSubmit={submitName}>
        <SettingRow label="Name" description={`Its short name, ${game.slug}, stays the same, so nothing breaks.`}>
          <Input className="w-56" aria-label="Game name" value={name} disabled={!canEdit} onChange={(e) => setName(e.target.value)} />
          {canEdit && (
            <Button disabled={!name.trim() || name.trim() === game.name || rename.isPending}>{rename.isPending ? "Saving…" : "Rename"}</Button>
          )}
        </SettingRow>
        {rename.error && <ErrorNote error={rename.error} className="px-4 pb-3" />}
      </form>
      <form onSubmit={submitEnv}>
        <SettingRow
          label="Environments"
          description={
            <span className="flex flex-wrap gap-1.5 pt-1">
              {game.environments.map((e) => (
                <span key={e.id} className="rounded-full border border-edge px-2.5 py-0.5 text-xs font-medium text-soft">
                  {e.name}
                </span>
              ))}
            </span>
          }
        >
          {canEdit && (
            <>
              <Input className="w-40" aria-label="New environment" placeholder="staging" value={env} onChange={(e) => setEnv(e.target.value.toLowerCase())} />
              <Button disabled={!env.trim() || addEnv.isPending}>Add</Button>
            </>
          )}
        </SettingRow>
        {addEnv.error && <ErrorNote error={addEnv.error} className="px-4 pb-3" />}
      </form>
    </SettingsGroup>
  );
}
