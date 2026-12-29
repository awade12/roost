import { useState } from "react";
import { Avatar, Button, ConfirmDialog, ErrorNote, Select, SettingsGroup } from "../../../components/ui/index.ts";
import { useMe } from "../../session/index.ts";
import { useCurrentOrg, useMembers } from "../../studio/index.ts";
import { useRemoveMember, useSetMemberRole } from "../api/use-studio-settings.ts";
import { InvitesCard } from "../components/InvitesCard.tsx";

type Role = "owner" | "dev" | "viewer";
const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: "owner", label: "Owner", hint: "Everything" },
  { value: "dev", label: "Dev", hint: "All but studio settings" },
  { value: "viewer", label: "Viewer", hint: "Can only look" },
];

type Member = { id: string; email: string; role: Role };
type RowProps = { member: Member; isMe: boolean; isOwner: boolean; onRole: (role: Role) => void; onRemove: () => void };

function MemberRow({ member: m, isMe, isOwner, onRole, onRemove }: RowProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
      <span className="flex min-w-0 flex-[1_1_220px] items-center gap-3">
        <Avatar name={m.email} />
        <span className="truncate font-medium" title={m.email}>
          {m.email}
        </span>
        {isMe && <span className="shrink-0 text-dim">You</span>}
      </span>
      {isOwner ? (
        <Select aria-label={`Role for ${m.email}`} size="sm" className="w-28" value={m.role} options={ROLES} onChange={onRole} />
      ) : (
        <span className="text-muted">{ROLES.find((r) => r.value === m.role)?.label}</span>
      )}
      <span className="flex w-16 justify-end">
        {(isOwner || isMe) && (
          <Button variant="quietDanger" size="sm" className="-mr-2" onClick={onRemove}>
            {isMe ? "Leave" : "Remove"}
          </Button>
        )}
      </span>
    </div>
  );
}

export function MembersPage() {
  const org = useCurrentOrg();
  const me = useMe().data;
  const members = useMembers(org?.id);
  const setRole = useSetMemberRole(org?.id ?? "");
  const remove = useRemoveMember(org?.id ?? "");
  const [removing, setRemoving] = useState<{ id: string; email: string } | null>(null);
  if (!org) return null; // OrgGate guarantees an org; this only satisfies the types.
  const isOwner = org.role === "owner";
  const leaving = removing?.id === me?.id;
  const error = setRole.error ?? remove.error;
  return (
    <>
      <SettingsGroup title="People" description="Owners can do everything, devs can do all but studio settings, viewers can only look.">
        {members.isPending && <p className="px-4 py-3 text-muted">Loading…</p>}
        {members.isError && <ErrorNote error={members.error} onRetry={() => void members.refetch()} className="px-4 py-3" />}
        {members.data?.map((m) => (
          <MemberRow key={m.id} member={m} isMe={m.id === me?.id} isOwner={isOwner} onRole={(role) => setRole.mutate({ userId: m.id, role })} onRemove={() => setRemoving({ id: m.id, email: m.email })} />
        ))}
        {error && <ErrorNote error={error} className="px-4 py-3" />}
      </SettingsGroup>
      {isOwner && <InvitesCard orgId={org.id} />}
      <ConfirmDialog
        open={removing !== null}
        title={leaving ? "Leave this studio?" : "Remove this person?"}
        description={`${removing?.email ?? ""} loses access to every game in ${org.name}.`}
        confirmLabel={leaving ? "Leave" : "Remove"}
        tone="danger"
        pending={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
      />
    </>
  );
}
