import { useState } from "react";
import { Button, ConfirmDialog, ErrorNote, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { formatAgo } from "../../../lib/format.ts";
import {
  useChannels,
  useDeleteChannel,
  useTestChannel,
  type AlertChannel,
} from "../api/use-channels.ts";
import { ChannelDialog } from "./ChannelDialog.tsx";

const KIND_LABEL: Record<AlertChannel["kind"], string> = {
  discord: "Discord",
  slack: "Slack",
  webhook: "Webhook",
  email: "Email",
};

/** The studio's alert channels: add (owners), test (devs), remove (owners). */
export function ChannelsCard({ orgId, role }: { orgId: string; role: "owner" | "dev" | "viewer" }) {
  const channels = useChannels(orgId);
  const test = useTestChannel(orgId);
  const remove = useDeleteChannel(orgId);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<AlertChannel | null>(null);
  const [tested, setTested] = useState<string | null>(null);
  const error = test.error ?? remove.error;
  const isOwner = role === "owner";

  return (
    <SettingsGroup
      title="Alert channels"
      description="Where alerts can go. Each alert picks which ones it uses."
      action={
        isOwner && (
          <Button className="font-medium" onClick={() => setAdding(true)}>
            Add channel
          </Button>
        )
      }
    >
      {channels.isPending && <p className="px-4 py-3 text-muted">Loading…</p>}
      {channels.isError && <ErrorNote error={channels.error} onRetry={() => void channels.refetch()} className="px-4 py-3" />}
      {channels.data?.length === 0 && <p className="px-4 py-3 text-muted">No channels yet. {isOwner ? "Add one to start getting alerts." : "Ask an owner to add one."}</p>}
      {channels.data?.map((ch) => (
        <ChannelRow
          key={ch.id}
          channel={ch}
          role={role}
          testing={test.isPending && tested === ch.id}
          sent={tested === ch.id && test.isSuccess}
          onTest={() => {
            setTested(ch.id);
            test.mutate(ch.id);
          }}
          onRemove={() => setRemoving(ch)}
        />
      ))}
      {error && <ErrorNote error={error} className="px-4 py-3" />}
      <ChannelDialog orgId={orgId} open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={removing !== null}
        title="Remove this channel?"
        description={`Alerts that use "${removing?.name ?? ""}" stop going there. Their other channels keep working.`}
        confirmLabel="Remove channel"
        tone="danger"
        pending={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
      />
    </SettingsGroup>
  );
}

type RowProps = {
  channel: AlertChannel;
  role: "owner" | "dev" | "viewer";
  testing: boolean;
  sent: boolean;
  onTest: () => void;
  onRemove: () => void;
};

function ChannelRow({ channel: ch, role, testing, sent, onTest, onRemove }: RowProps) {
  return (
    <SettingRow label={ch.name} description={<span className="break-all">{[KIND_LABEL[ch.kind], ch.hint, `added ${formatAgo(ch.createdAt)}`].filter(Boolean).join(", ")}</span>}>
      {sent && <span className="text-ok">Sent</span>}
      {role !== "viewer" && (
        <Button variant="ghost" size="sm" className="max-sm:-ml-2" disabled={testing} onClick={onTest}>
          {testing ? "Sending…" : "Send a test"}
        </Button>
      )}
      {role === "owner" && (
        <Button variant="quietDanger" size="sm" className="-mr-2" onClick={onRemove}>
          Remove
        </Button>
      )}
    </SettingRow>
  );
}
