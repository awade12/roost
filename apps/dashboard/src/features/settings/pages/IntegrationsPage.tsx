import { ChannelsCard } from "../../alerts/index.ts";
import { LinearCard } from "../../integrations/index.ts";
import { useCurrentOrg } from "../../studio/index.ts";

export function IntegrationsPage() {
  const org = useCurrentOrg();
  if (!org) return null; // OrgGate guarantees an org; this only satisfies the types.
  return (
    <>
      <ChannelsCard orgId={org.id} role={org.role} />
      <LinearCard orgId={org.id} isOwner={org.role === "owner"} />
    </>
  );
}
