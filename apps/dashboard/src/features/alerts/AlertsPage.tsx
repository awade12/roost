import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ListHeading } from "../../components/page/Block.tsx";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, EmptyState, ErrorNote } from "../../components/ui/index.ts";
import { useCurrentOrg, useEnvironment, type Game } from "../studio/index.ts";
import { useAlerts, type AlertRule } from "./api/use-alerts.ts";
import { useChannels } from "./api/use-channels.ts";
import { AlertHistory } from "./components/AlertHistory.tsx";
import { RuleDialog } from "./components/RuleDialog.tsx";
import { RuleList } from "./components/RuleList.tsx";

function NoChannels() {
  return (
    <EmptyState title="Where should alerts go?">
      <p>Roost can tell you about new crashes on Discord, Slack, by email or on your own webhook.</p>
      <Link to="/settings/integrations" className="mt-2 inline-block font-medium text-soft hover:text-fg">
        Add a channel
      </Link>
    </EmptyState>
  );
}

function Alerts({ game, orgId, canEdit }: { game: Game; orgId: string; canEdit: boolean }) {
  const data = useAlerts(game.id);
  const channels = useChannels(orgId);
  const [editing, setEditing] = useState<AlertRule | "new" | null>(null);
  const newRule = (
    <Button variant="primary" size="bar" onClick={() => setEditing("new")}>
      New alert
    </Button>
  );
  if (data.isPending || channels.isPending) return <Loading />;
  const failed = data.isError ? data : channels.isError ? channels : null;
  if (!data.data || !channels.data) return failed && <ErrorNote error={failed.error} onRetry={() => void failed.refetch()} className="px-5 pt-6 md:px-10" />;
  const { rules, history } = data.data;
  const noChannels = channels.data.length === 0;
  return (
    <div className="flex flex-col gap-8 pt-1 pb-12">
      {canEdit && !noChannels && <PageBar actions={newRule} />}
      {noChannels && <NoChannels />}
      {(!noChannels || rules.length > 0) && (
        <section>
          <ListHeading title="Tell someone when" />
          {rules.length === 0 && <p className="px-5 py-4 text-muted">No alerts yet. A good first one is new crashes in production.</p>}
          <RuleList gameId={game.id} rules={rules} environments={game.environments} channels={channels.data} canEdit={canEdit} onEdit={setEditing} />
        </section>
      )}
      {(!noChannels || history.length > 0) && (
        <section>
          <ListHeading title="Sent lately" note="Checked every minute" />
          <AlertHistory history={history} />
        </section>
      )}
      {editing && <RuleDialog gameId={game.id} rule={editing === "new" ? null : editing} environments={game.environments} channels={channels.data} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Who gets told about what for the selected game, and what was sent. */
export function AlertsPage() {
  const org = useCurrentOrg();
  const { selected, games } = useEnvironment();
  if (!org || games.isPending) return <Loading />;
  if (!selected) return <NoGame>Alerts about new crashes and sudden spikes are set up here.</NoGame>;
  return <Alerts key={selected.game.id} game={selected.game} orgId={org.id} canEdit={org.role !== "viewer"} />;
}
