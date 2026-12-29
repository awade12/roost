import type { Features, Platform } from "@roost/setup";
import { Button, Chip, Field, Segmented, Select } from "../../../components/ui/index.ts";
import type { Game } from "../../studio/index.ts";
import type { SetupChoice } from "../use-setup-files.ts";

const PLATFORMS: { value: Platform; label: string }[] = [
  { value: "expo", label: "Expo" },
  { value: "web", label: "Web" },
  { value: "rust", label: "Rust" },
];
const FEATURES: { key: keyof Features; label: string; rustOnly?: boolean }[] = [
  { key: "crashes", label: "Crashes" },
  { key: "nativeCrashes", label: "Native crashes", rustOnly: true },
  { key: "reports", label: "Bug reports" },
  { key: "flags", label: "Flags" },
  { key: "ai", label: "AI" },
  { key: "debugFiles", label: "Symbols / source maps" },
];

type Props = { game: Game; choice: SetupChoice; onChange: (c: SetupChoice) => void; onCreateKey: () => void; creatingKey: boolean };

export function SetupOptions({ game, choice, onChange, onCreateKey, creatingKey }: Props) {
  const set = (patch: Partial<SetupChoice>) => onChange({ ...choice, ...patch });
  const toggle = (key: keyof Features) => set({ features: { ...choice.features, [key]: !choice.features[key] } });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr] sm:gap-3">
        <Field group label="Environment">
          <Select aria-label="Environment" value={choice.envId} options={game.environments.map((e) => ({ value: e.id, label: e.name }))} onChange={(envId) => set({ envId, clientKey: null })} />
        </Field>
        <Field group label="Game is built with">
          <Segmented label="Platform" options={PLATFORMS} value={choice.platform} onChange={(platform) => set({ platform })} />
        </Field>
      </div>
      <Field group label="Include">
        <div className="flex flex-wrap gap-1.5">
          {FEATURES.filter((f) => !f.rustOnly || choice.platform === "rust").map((f) => (
            <Chip key={f.key} on={choice.features[f.key]} onClick={() => toggle(f.key)}>
              {f.label}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <span className="min-w-0 flex-[1_1_240px] text-muted">
          {choice.clientKey ? <>A new client key is written into the guide. It's shown only here, so copy the files now.</> : <>The guide reads the client key from an env var. Or put a fresh one in it:</>}
        </span>
        {!choice.clientKey && (
          <Button size="sm" className="shrink-0" disabled={creatingKey} onClick={onCreateKey}>
            {creatingKey ? "Creating…" : "Create client key"}
          </Button>
        )}
      </div>
    </div>
  );
}
