import { useEffect, useRef, useState, type FormEvent } from "react";
import { ErrorNote, Input } from "../../../../components/ui/index.ts";
import { cn } from "../../../../lib/cn.ts";
import { LABEL_COLORS, useGameLabels, useLabelMutations, type LabelColor } from "../../api/use-issue-collab.ts";
import { LABEL_DOT, LabelChip } from "../list/LabelChip.tsx";

type Props = { gameId: string; issueId: string; current: { id: string; name: string; color: string }[]; disabled: boolean };

/** Inline form at the bottom of the picker: name + color, then it's applied to the issue. */
function NewLabel({ gameId, issueId }: { gameId: string; issueId: string }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<LabelColor>("blue");
  const { toggle, create } = useLabelMutations(gameId, issueId);
  const add = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { name: name.trim(), color },
      {
        onSuccess: (label) => {
          setName("");
          toggle.mutate({ labelId: label.id, on: true });
        },
      },
    );
  };
  return (
    <form onSubmit={add} className="mt-1 flex flex-col gap-2 border-t border-border p-2">
      <Input size="sm" placeholder="New label" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Label color">
        {LABEL_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={c} onClick={() => setColor(c)} className={cn("size-5 rounded-full border-2", c === color ? "border-fg" : "border-transparent")}>
            <span className={cn("block size-full rounded-full", LABEL_DOT[c])} />
          </button>
        ))}
      </div>
      {create.error && <p className="text-xs text-danger">{create.error.message}</p>}
    </form>
  );
}

/** Shows the issue's labels; the popover toggles game labels and creates new ones. */
export function LabelPicker({ gameId, issueId, current, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const labels = useGameLabels(gameId);
  const { toggle } = useLabelMutations(gameId, issueId);
  const failed = toggle.error ?? labels.error;
  const on = new Set(current.map((l) => l.id));

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative flex min-h-7 flex-wrap items-center gap-1.5">
      {current.map((l) => (
        <LabelChip key={l.id} name={l.name} color={l.color} />
      ))}
      {disabled && current.length === 0 && <span className="text-dim">No labels</span>}
      {!disabled && (
        <button className="h-5 rounded-full border border-dashed border-faint px-2 text-[11px] text-muted hover:text-fg" aria-expanded={open} onClick={() => setOpen(!open)}>
          {current.length ? "Edit" : "Add a label"}
        </button>
      )}
      {open && (
        <div className="absolute top-full right-0 z-40 mt-1 w-64 rounded-lg border border-edge bg-raised p-1 shadow-xl shadow-black/40">
          <div className="max-h-56 overflow-y-auto">
          {(labels.data ?? []).map((l) => (
            <button key={l.id} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => toggle.mutate({ labelId: l.id, on: !on.has(l.id) })}>
              <span className={cn("flex size-3.5 shrink-0 items-center justify-center rounded border", on.has(l.id) ? "border-fg bg-fg text-bg" : "border-border")}>{on.has(l.id) && "✓"}</span>
              <span className={cn("size-2 shrink-0 rounded-full", LABEL_DOT[l.color])} />
              <span className="truncate">{l.name}</span>
            </button>
          ))}
          </div>
          {failed && <ErrorNote error={failed} className="px-2 py-1 text-xs" />}
          <NewLabel gameId={gameId} issueId={issueId} />
        </div>
      )}
    </div>
  );
}
