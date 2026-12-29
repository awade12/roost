import { useState } from "react";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, ConfirmDialog, EmptyState, ErrorNote } from "../../components/ui/index.ts";
import { useCurrentOrg, useEnvironment } from "../studio/index.ts";
import { useDeleteFlag, useFlags, type Flag } from "./api/use-flags.ts";
import { FlagDialog } from "./components/FlagDialog.tsx";
import { FlagList } from "./components/FlagList.tsx";

const SNIPPET = `roost.flags.getBoolean("new_shop", false)
roost.flag_bool("new_shop", false) // Rust`;

function Empty() {
  return (
    <EmptyState title="No flags yet">
      <p>Turn features on, change values or try something on a few players, without an update. Make a flag, then read it in the game:</p>
      <pre className="mt-3 overflow-x-auto rounded-[10px] border border-border bg-bg p-3 text-left font-mono text-xs">{SNIPPET}</pre>
    </EmptyState>
  );
}

function Flags({ envId, envName }: { envId: string; envName: string }) {
  const flags = useFlags(envId);
  const remove = useDeleteFlag(envId);
  const [editing, setEditing] = useState<Flag | "new" | null>(null);
  const [deleting, setDeleting] = useState<Flag | null>(null);
  const canEdit = (useCurrentOrg()?.role ?? "viewer") !== "viewer";
  const close = () => {
    setDeleting(null);
    setEditing(null);
  };
  return (
    <div className="flex flex-col pb-6">
      {canEdit && (
        <PageBar
          actions={
            <Button variant="primary" size="bar" onClick={() => setEditing("new")}>
              New flag
            </Button>
          }
        />
      )}
      {flags.isPending && <Loading />}
      {flags.isError && <ErrorNote error={flags.error} onRetry={() => void flags.refetch()} className="px-5 py-3" />}
      {flags.data?.length === 0 && <Empty />}
      {flags.data && flags.data.length > 0 && (
        <>
          <p className="px-5 pt-1 pb-4 text-muted">These are for {envName}. Games pick up changes within minutes.</p>
          <FlagList flags={flags.data} onOpen={canEdit ? setEditing : undefined} />
        </>
      )}
      {editing && <FlagDialog environmentId={envId} flag={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDelete={() => editing !== "new" && setDeleting(editing)} />}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.key ?? ""}?`}
        description={
          <>
            <p>Games stop getting it and fall back to the default in their code.</p>
            {remove.error && <ErrorNote error={remove.error} className="mt-2" />}
          </>
        }
        confirmLabel="Delete flag"
        tone="danger"
        pending={remove.isPending}
        onCancel={() => {
          remove.reset();
          setDeleting(null);
        }}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: close })}
      />
    </div>
  );
}

/** Values and features you can change without an update, for the selected environment. */
export function ConfigPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>Features you can turn on and off without an update show up here.</NoGame>;
  return <Flags key={selected.env.id} envId={selected.env.id} envName={selected.env.name} />;
}
