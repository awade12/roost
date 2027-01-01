import { useState } from "react";
import { ConfirmDialog, ErrorNote, Select, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { formatCount } from "../../../lib/format.ts";
import { usePlayerData, useRemovalPreview, useSavePlayerData, type RemovalPreview } from "../api/use-player-data.ts";

const FOREVER = "forever";
const DAYS = [60, 90, 180, 365, 730];

const LABELS: [keyof RemovalPreview, string, string][] = [
  ["events", "event", "events"],
  ["crashes", "crash", "crashes"],
  ["issues", "issue", "issues"],
  ["reports", "problem report", "problem reports"],
  ["files", "attached file", "attached files"],
  ["aiCalls", "AI call", "AI calls"],
];

function PreviewText({ preview }: { preview: RemovalPreview }) {
  const parts = LABELS.filter(([key]) => preview[key] > 0).map(([key, one, many]) => formatCount(preview[key], one, many));
  if (parts.length === 0) return <>Nothing is that old yet, so nothing goes right now.</>;
  return (
    <>
      Within about 6 hours this deletes <span className="font-medium text-fg">{parts.join(", ")}</span>.
    </>
  );
}

/** Spells out what goes, with today's numbers, before any of it does. */
function ConfirmDays({ gameId, days, onClose }: { gameId: string; days: number; onClose: () => void }) {
  const preview = useRemovalPreview(gameId, days);
  const save = useSavePlayerData(gameId);
  return (
    <ConfirmDialog
      open
      tone="danger"
      title={`Delete player data after ${days} days?`}
      confirmLabel="Delete old data"
      // No numbers, no button: nobody should agree to this blind.
      pending={save.isPending || !preview.data}
      onConfirm={() => save.mutate(days, { onSuccess: onClose })}
      onCancel={onClose}
      description={
        <span className="flex flex-col gap-2">
          <span>
            {preview.isPending && "Counting what's that old…"}
            {preview.data && <PreviewText preview={preview.data} />}
          </span>
          <span>From then on, anything older goes by itself. It's deleted for good: you can't get it back here.</span>
          {preview.error && <ErrorNote error={preview.error} onRetry={() => void preview.refetch()} />}
          {save.error && <ErrorNote error={save.error} />}
        </span>
      }
    />
  );
}

const options = (min: number, saved: number | null) => {
  const days = [...new Set([...DAYS.filter((d) => d >= min), ...(saved ? [saved] : [])])].sort((a, b) => a - b);
  return [{ value: FOREVER, label: "Forever" }, ...days.map((d) => ({ value: String(d), label: `${d} days` }))];
};

/** How long this game keeps what its players send. Saved on its own, because it deletes things. */
export function PlayerDataCard({ gameId }: { gameId: string }) {
  const { data, isPending, error, refetch } = usePlayerData(gameId);
  const save = useSavePlayerData(gameId);
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (value: string) => {
    if (value === FOREVER) save.mutate(null);
    else if (Number(value) !== data?.days) setPicked(Number(value));
  };
  return (
    <SettingsGroup title="Player data" description="How long Roost keeps what players of this game send.">
      <SettingRow
        label="Keep player data"
        description="Events, crashes, problem reports with their files, and AI calls. Older ones are deleted for good, and so are issues that haven't happened since, with their comments. Sign-ups, settings and debug files stay."
      >
        {data && (
          <Select
            aria-label="Keep player data"
            className="w-40"
            disabled={!data.canEdit || save.isPending}
            value={data.days === null ? FOREVER : String(data.days)}
            options={options(data.minDays, data.days)}
            onChange={pick}
          />
        )}
        {isPending && <span className="text-muted">Loading…</span>}
      </SettingRow>
      {error && (
        <div className="px-4 py-3">
          <ErrorNote error={error} onRetry={() => void refetch()} />
        </div>
      )}
      {save.error && (
        <div className="px-4 py-3">
          <ErrorNote error={save.error} />
        </div>
      )}
      {data && !data.canEdit && <p className="px-4 py-3 text-muted">Only owners can change this.</p>}
      {picked !== null && <ConfirmDays gameId={gameId} days={picked} onClose={() => setPicked(null)} />}
    </SettingsGroup>
  );
}
