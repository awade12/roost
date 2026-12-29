import { useState } from "react";
import { Button, ConfirmDialog, ErrorNote, Switch } from "../../../components/ui/index.ts";
import type { Environment } from "../../studio/index.ts";
import { useDeleteRule, useSaveRule, type AlertRule } from "../api/use-alerts.ts";
import type { AlertChannel } from "../api/use-channels.ts";
import { ruleText } from "../rule-text.ts";

type Props = {
  gameId: string;
  rules: AlertRule[];
  environments: Environment[];
  channels: AlertChannel[];
  canEdit: boolean;
  onEdit: (rule: AlertRule) => void;
};

type RowProps = { rule: AlertRule; text: string; canEdit: boolean; onToggle: (enabled: boolean) => void; onEdit: () => void; onDelete: () => void };

function Row({ rule, text, canEdit, onToggle, onEdit, onDelete }: RowProps) {
  return (
    <li className="flex items-start gap-4 border-b border-border px-5 py-3">
      <Switch hideLabel label={`Turn on ${rule.name}`} checked={rule.enabled} disabled={!canEdit} onChange={onToggle} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={rule.enabled ? "font-medium break-words" : "font-medium break-words text-muted"}>{rule.name}</span>
        <span className="break-words text-muted">{text}</span>
      </div>
      {canEdit && (
        <div className="-my-1 -mr-2 flex shrink-0 max-sm:flex-col">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="quietDanger" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

export function RuleList({ gameId, rules, environments, channels, canEdit, onEdit }: Props) {
  const save = useSaveRule(gameId);
  const remove = useDeleteRule(gameId);
  const [deleting, setDeleting] = useState<AlertRule | null>(null);
  const error = save.error ?? remove.error;
  return (
    <>
      <ul>
        {rules.map((r) => (
          <Row
            key={r.id}
            rule={r}
            text={ruleText(r, environments, channels)}
            canEdit={canEdit}
            onToggle={(enabled) => save.mutate({ id: r.id, form: { ...r, enabled } })}
            onEdit={() => onEdit(r)}
            onDelete={() => setDeleting(r)}
          />
        ))}
      </ul>
      {error && <ErrorNote error={error} className="px-5 py-3" />}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this alert?"
        description={`"${deleting?.name ?? ""}" stops sending. What it already sent is removed from the list too.`}
        confirmLabel="Delete alert"
        tone="danger"
        pending={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
      />
    </>
  );
}
