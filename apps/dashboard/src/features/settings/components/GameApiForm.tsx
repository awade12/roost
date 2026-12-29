import { useState, type FormEvent, type ReactNode } from "react";
import { DefaultHint, Input, SaveBar, Select, SettingRow, SettingsGroup, Switch } from "../../../components/ui/index.ts";
import type { GameSettings, GameSettingsData } from "../api/use-game-settings.ts";
import { useSaveGameSettings } from "../api/use-game-settings.ts";

const RESOLVE_OPTIONS = [0, 1, 3, 7, 14, 30, 90].map((d) => ({
  value: String(d),
  label: d === 0 ? "Never" : `After ${d} day${d === 1 ? "" : "s"}`,
}));

/** The game API switches and issue behaviour: one form, saved together. */
export function GameApiForm({ gameId, data }: { gameId: string; data: GameSettingsData }) {
  const [form, setForm] = useState<GameSettings>(data.settings);
  const save = useSaveGameSettings(gameId);
  const { defaults, canEdit } = data;
  const dirty = JSON.stringify(form) !== JSON.stringify(data.settings);
  const set: Setter = (group, patch) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], ...patch } }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-10">
      <ApiSection form={form} set={set} defaults={defaults} canEdit={canEdit} />
      <IssuesSection
        form={form}
        set={set}
        defaults={defaults}
        canEdit={canEdit}
        footer={
          canEdit ? (
            <SaveBar
              dirty={dirty}
              pending={save.isPending}
              saved={save.isSuccess}
              error={save.error}
              onReset={() => setForm(data.settings)}
            />
          ) : (
            <p className="px-4 py-3 text-muted">Only owners can change these.</p>
          )
        }
      />
    </form>
  );
}

type Setter = <K extends keyof GameSettings>(group: K, patch: Partial<GameSettings[K]>) => void;
type SectionProps = { form: GameSettings; set: Setter; defaults: GameSettings; canEdit: boolean };

function ApiSection({ form, set, defaults, canEdit }: SectionProps) {
  return (
    <SettingsGroup
      title="Game API"
      description="How builds of this game talk to Roost. Changes apply within 30 seconds."
    >
      <SettingRow
        label="Accept data from games"
        description={
          form.api.enabled
            ? "Events, crashes, reports and AI calls come in."
            : "Paused. Every call is refused and the game drops what it had to send. For abuse or a build gone wild."
        }
      >
        <Switch
          hideLabel
          label="Accept data from games"
          checked={form.api.enabled}
          disabled={!canEdit}
          onChange={(enabled) => set("api", { enabled })}
        />
      </SettingRow>
      <SettingRow
        label="Calls per key"
        description="How often one key may call Roost. A player sends a few a minute, so this covers many players."
      >
        <DefaultHint
          value={defaults.api.requestsPerMinute}
          current={form.api.requestsPerMinute}
          onReset={() => set("api", { requestsPerMinute: defaults.api.requestsPerMinute })}
        />
        <Input
          type="number"
          min={10}
          max={100000}
          className="w-40"
          inputClassName="text-right"
          suffix="/ min"
          disabled={!canEdit}
          value={form.api.requestsPerMinute}
          onChange={(e) => set("api", { requestsPerMinute: Number(e.target.value) })}
        />
      </SettingRow>
    </SettingsGroup>
  );
}

function IssuesSection({
  form,
  set,
  defaults,
  canEdit,
  footer,
}: SectionProps & { footer: ReactNode }) {
  return (
    <SettingsGroup title="Issues" description="How crash and error reports become issues.">
      <SettingRow
        label="What counts as the same issue"
        description="How many lines of the stack trace must match for two crashes to be the same issue. Fewer merges more of them. Only counts for new crashes."
      >
        <DefaultHint
          value={defaults.issues.groupingFrames}
          current={form.issues.groupingFrames}
          onReset={() => set("issues", { groupingFrames: defaults.issues.groupingFrames })}
        />
        <Input
          type="number"
          min={1}
          max={10}
          className="w-40"
          inputClassName="text-right"
          suffix="lines"
          disabled={!canEdit}
          value={form.issues.groupingFrames}
          onChange={(e) => set("issues", { groupingFrames: Number(e.target.value) })}
        />
      </SettingRow>
      <SettingRow
        label="Mark as fixed by itself"
        description="Issues nobody has run into for a while. If one happens again, it reopens."
      >
        <Select
          aria-label="Mark as fixed by itself"
          className="w-40"
          disabled={!canEdit}
          value={String(form.issues.autoResolveDays)}
          options={
            RESOLVE_OPTIONS.some((o) => o.value === String(form.issues.autoResolveDays))
              ? RESOLVE_OPTIONS
              : [
                  ...RESOLVE_OPTIONS,
                  {
                    value: String(form.issues.autoResolveDays),
                    label: `After ${form.issues.autoResolveDays} days`,
                  },
                ]
          }
          onChange={(v) => set("issues", { autoResolveDays: Number(v) })}
        />
      </SettingRow>
      {footer}
    </SettingsGroup>
  );
}
