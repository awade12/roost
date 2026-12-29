import { useState, type FormEvent } from "react";
import { Input, SaveBar, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import type { AiLimits } from "../api/use-ai.ts";
import { useSaveLimits } from "../api/use-ai-mutations.ts";

const FIELDS = [
  { key: "monthlyCapCents", label: "The whole game, each month", unit: "USD" },
  { key: "playerDailyTokens", label: "One player, each day", unit: "tokens" },
  { key: "playerPerMinute", label: "One player, each minute", unit: "calls" },
] as const;

/** Spend and abuse limits. Only owners can change them; a hit limit returns `rate_limited` to the game. */
export function LimitsForm({ gameId, limits, isOwner }: { gameId: string; limits: AiLimits; isOwner: boolean }) {
  // Edited in dollars, stored in cents.
  const saved = { ...limits, monthlyCapCents: limits.monthlyCapCents / 100 };
  const [form, setForm] = useState(saved);
  const save = useSaveLimits(gameId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, monthlyCapCents: Math.round(form.monthlyCapCents * 100) });
  };
  return (
    <form onSubmit={submit}>
      <SettingsGroup
        title="AI limits"
        description={
          <>
            When one is reached, the game gets a <code className="font-mono text-xs">rate_limited</code> error it can handle, never a surprise bill.
          </>
        }
      >
        {FIELDS.map((f) => (
          <SettingRow key={f.key} label={f.label}>
            <Input
              type="number"
              aria-label={f.label}
              min={0}
              step={f.key === "monthlyCapCents" ? 0.01 : 1}
              disabled={!isOwner}
              className="w-40"
              inputClassName="text-right"
              suffix={f.unit}
              value={form[f.key]}
              onChange={(e) => setForm((s) => ({ ...s, [f.key]: Number(e.target.value) }))}
            />
          </SettingRow>
        ))}
        {isOwner ? (
          <SaveBar dirty={JSON.stringify(form) !== JSON.stringify(saved)} pending={save.isPending} saved={save.isSuccess} error={save.error} onReset={() => setForm(saved)} label="Save limits" />
        ) : (
          <p className="px-4 py-3 text-muted">Only owners can change these.</p>
        )}
      </SettingsGroup>
    </form>
  );
}
