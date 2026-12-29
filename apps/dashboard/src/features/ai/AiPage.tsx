import { useState } from "react";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, ErrorNote, Select } from "../../components/ui/index.ts";
import { useCurrentOrg, useEnvironment } from "../studio/index.ts";
import { setCostPrecision, useCostPrecision } from "./api/cost-precision.ts";
import { useAi, type AiTemplate } from "./api/use-ai.ts";
import { LimitsForm } from "./components/LimitsForm.tsx";
import { TemplateEditor } from "./components/TemplateEditor.tsx";
import { Templates } from "./components/Templates.tsx";
import { UsageStats } from "./components/UsageStats.tsx";

export function AiPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>The prompts your game uses, and what they cost, show up here.</NoGame>;
  return <GameAi key={selected.game.id} gameId={selected.game.id} />;
}

function GameAi({ gameId }: { gameId: string }) {
  const role = useCurrentOrg()?.role ?? "viewer";
  const ai = useAi(gameId);
  // undefined = closed, null = new prompt, otherwise the one being edited.
  const [editing, setEditing] = useState<AiTemplate | null | undefined>(undefined);
  const precision = useCostPrecision();
  const canEdit = role !== "viewer";

  if (ai.isPending) return <Loading />;
  if (!ai.data) return <ErrorNote error={ai.error} onRetry={() => void ai.refetch()} className="px-5 pt-6 md:px-10" />;
  const actions = (
    <>
      {/* Most calls cost a fraction of a cent: Exact shows what rounding to the cent hides. */}
      <Select
        quiet
        aria-label="How costs are shown"
        align="end"
        value={precision}
        options={[
          { value: "rounded", label: "Rounded costs" },
          { value: "exact", label: "Exact costs" },
        ]}
        onChange={setCostPrecision}
      />
      {canEdit && (
        <Button variant="primary" size="bar" onClick={() => setEditing(null)}>
          New prompt
        </Button>
      )}
    </>
  );
  return (
    <div className="flex flex-col gap-8 pt-6 pb-12">
      <PageBar actions={actions} />
      <div className="px-5">
        <UsageStats data={ai.data} />
      </div>
      <Templates data={ai.data} onEdit={canEdit ? setEditing : undefined} />
      <div className="max-w-3xl px-5 min-[1180px]:max-w-[1240px]">
        <LimitsForm key={JSON.stringify(ai.data.limits)} gameId={gameId} limits={ai.data.limits} isOwner={role === "owner"} />
      </div>
      {editing !== undefined && <TemplateEditor gameId={gameId} template={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
