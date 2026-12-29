import { useState, type FormEvent } from "react";
import { Button, ErrorNote, Input, Select, SettingRow, SettingsGroup } from "../../../components/ui/index.ts";
import { formatAgo } from "../../../lib/format.ts";
import { useInvites, useRevokeInvite, useSendInvite } from "../api/use-studio-settings.ts";

type Role = "owner" | "dev" | "viewer";
const ROLES: { value: Role; label: string }[] = [
  { value: "dev", label: "Dev" },
  { value: "viewer", label: "Viewer" },
  { value: "owner", label: "Owner" },
];
const roleName = (role: string) => ROLES.find((r) => r.value === role)?.label ?? role;

/** Owners invite people by email; the link works for 7 days and only for that address. */
export function InvitesCard({ orgId }: { orgId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("dev");
  const pending = useInvites(orgId, true);
  const send = useSendInvite(orgId);
  const revoke = useRevokeInvite(orgId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail("") });
  };
  const error = send.error ?? revoke.error;
  return (
    <SettingsGroup title="Invite someone" description="They get an email with a link that works for 7 days, and join by signing in with that address.">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Input className="min-w-0 flex-[1_1_220px]" type="email" aria-label="Email address" placeholder="name@studio.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Select aria-label="Role" className="w-28" value={role} options={ROLES} onChange={setRole} />
        <Button variant="primary" size="lg" disabled={!email.includes("@") || send.isPending}>
          {send.isPending ? "Sending…" : "Send invite"}
        </Button>
        {send.isSuccess && !email && <span className="text-muted">Sent</span>}
      </form>
      {error && <ErrorNote error={error} className="px-4 py-3" />}
      {pending.data?.map((i) => (
        <SettingRow key={i.id} label={i.email} description={`${roleName(i.role)}, invited ${formatAgo(i.createdAt)}`}>
          <Button variant="quietDanger" size="sm" className="-mr-2" disabled={revoke.isPending} onClick={() => revoke.mutate(i.id)}>
            Take back
          </Button>
        </SettingRow>
      ))}
    </SettingsGroup>
  );
}
