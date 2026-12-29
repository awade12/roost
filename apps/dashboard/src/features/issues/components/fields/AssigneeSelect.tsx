import { Avatar, ErrorNote, Select } from "../../../../components/ui/index.ts";
import { personName } from "../../../../lib/format.ts";
import { useCurrentOrg, useMembers } from "../../../studio/index.ts";
import { useAssign } from "../../api/use-issue-collab.ts";

const NONE = "none";

export function AssigneeSelect({ issueId, assigneeId, disabled }: { issueId: string; assigneeId: string | null; disabled: boolean }) {
  const members = useMembers(useCurrentOrg()?.id);
  const assign = useAssign(issueId);
  const options = [{ value: NONE, label: "No one" }, ...(members.data ?? []).map((m) => ({ value: m.id, label: personName(m.email), hint: m.email }))];
  const email = members.data?.find((m) => m.id === assigneeId)?.email;
  return (
    <div>
      <div className="flex items-center gap-2">
      <Avatar name={email && personName(email)} className="-ml-0.5" />
        <Select
          quiet
      className="-ml-1 min-w-0 flex-1"
      aria-label="Assignee"
      disabled={disabled || assign.isPending}
      value={assigneeId ?? NONE}
      options={options}
      onChange={(v) => assign.mutate(v === NONE ? null : v)}
      />
      </div>
      {assign.error && <ErrorNote error={assign.error} className="text-xs" />}
    </div>
  );
}
