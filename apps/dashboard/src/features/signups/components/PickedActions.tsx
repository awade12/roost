import { useState } from "react";
import { Button, ConfirmDialog, ErrorNote } from "../../../components/ui/index.ts";
import { formatCount } from "../../../lib/format.ts";
import { useRemoveSignups, useSetInvited, type Signup } from "../api/use-signups.ts";

type Props = { environmentId: string; people: Signup[]; onDone: () => void };

/** Mark the picked people as invited, take that back, or delete them. */
export function PickedActions({ environmentId, people, onDone }: Props) {
  const invite = useSetInvited(environmentId);
  const remove = useRemoveSignups(environmentId);
  const [deleting, setDeleting] = useState(false);
  const ready = people.filter((p) => p.confirmedAt && !p.invitedAt).map((p) => p.id);
  const invited = people.filter((p) => p.invitedAt).map((p) => p.id);
  const only = people.length === 1 ? people[0]?.email : undefined;
  const mark = (ids: string[], value: boolean) => invite.mutate({ ids, invited: value }, { onSuccess: onDone });
  return (
    <span className="-mr-2 flex items-center gap-1">
      {invite.error && <ErrorNote error={invite.error} className="mr-2" />}
      {ready.length > 0 && (
        <Button variant="ghost" size="sm" disabled={invite.isPending} onClick={() => mark(ready, true)}>
          Mark {ready.length < people.length && `${ready.length} `}as invited
        </Button>
      )}
      {ready.length === 0 && invited.length > 0 && (
        <Button variant="ghost" size="sm" disabled={invite.isPending} onClick={() => mark(invited, false)}>
          Mark as not invited
        </Button>
      )}
      <Button variant="quietDanger" size="sm" onClick={() => setDeleting(true)}>
        Delete
      </Button>
      <ConfirmDialog
        open={deleting}
        title={`Delete ${only ?? formatCount(people.length, "person", "people")}?`}
        description={
          <>
            <p>{only ? "Their email is" : "Their emails are"} removed from this list for good. To come back, they have to sign up again.</p>
            {remove.error && <ErrorNote error={remove.error} className="mt-2" />}
          </>
        }
        confirmLabel="Delete"
        tone="danger"
        pending={remove.isPending}
        onCancel={() => {
          remove.reset();
          setDeleting(false);
        }}
        onConfirm={() => remove.mutate(people.map((p) => p.id), { onSuccess: onDone })}
      />
    </span>
  );
}
