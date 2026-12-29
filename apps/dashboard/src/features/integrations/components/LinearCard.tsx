import { useState, type FormEvent } from "react";
import { Button, ConfirmDialog, ErrorNote, Field, Input, Select, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { useIntegrations, useLinearSetup } from "../api/use-linear.ts";

function Connect({ orgId }: { orgId: string }) {
  const [apiKey, setApiKey] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const { findTeams, connect } = useLinearSetup(orgId);
  const teams = findTeams.data;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!teams) findTeams.mutate(apiKey.trim(), { onSuccess: (t) => setTeamId(t[0]?.id ?? null) });
    else if (teamId) connect.mutate({ apiKey: apiKey.trim(), teamId });
  };
  const error = findTeams.error ?? connect.error;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
        <Field label="Linear API key" hint="Make one in Linear, under Settings, then API. It's stored encrypted and never shown again.">
          <Input
            type="password"
            autoComplete="off"
            placeholder="lin_api_…"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              findTeams.reset();
            }}
          />
        </Field>
        {teams && (
          <Field group label="Team">
            <Select aria-label="Linear team" value={teamId} onChange={setTeamId} options={teams.map((t) => ({ value: t.id, label: t.name, hint: t.key }))} />
          </Field>
        )}
      </div>
      {error && <ErrorNote error={error} />}
      <Button variant="primary" className="self-end" disabled={!apiKey.trim() || findTeams.isPending || connect.isPending}>
        {teams ? "Connect Linear" : findTeams.isPending ? "Checking…" : "Check key"}
      </Button>
    </form>
  );
}

/** Studio-level Linear connection. Only owners can change it. */
export function LinearCard({ orgId, isOwner }: { orgId: string; isOwner: boolean }) {
  const integrations = useIntegrations(orgId);
  const { disconnect } = useLinearSetup(orgId);
  const [confirming, setConfirming] = useState(false);
  const linear = integrations.data?.linear;
  return (
    <SettingsGroup title="Linear" description="Send an issue to Linear with one click.">
      {integrations.isPending && <p className="px-4 py-3 text-muted">Loading…</p>}
      {integrations.isError && <ErrorNote error={integrations.error} onRetry={() => void integrations.refetch()} className="px-4 py-3" />}
      {linear && (
        <SettingRow label="Connected" description={`Issues go to ${linear.teamName} (${linear.teamKey})`}>
          {isOwner && <Button onClick={() => setConfirming(true)}>Disconnect</Button>}
        </SettingRow>
      )}
      {integrations.data && !linear && (isOwner ? <Connect orgId={orgId} /> : <p className="px-4 py-3 text-muted">Not connected. An owner can connect Linear here.</p>)}
      {disconnect.error && <ErrorNote error={disconnect.error} className="px-4 py-3" />}
      <ConfirmDialog
        open={confirming}
        title="Disconnect Linear?"
        description="The saved key is deleted. Issues already sent keep their Linear links."
        confirmLabel="Disconnect"
        tone="danger"
        pending={disconnect.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => disconnect.mutate(undefined, { onSettled: () => setConfirming(false) })}
      />
    </SettingsGroup>
  );
}
