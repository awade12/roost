import { useState } from "react";
import { Block, MoreButton } from "../../../../components/page/Block.tsx";
import { cn } from "../../../../lib/cn.ts";
import { beforeText } from "../../text/wording.ts";

const LEVEL_DOT: Record<string, string> = { fatal: "bg-danger", error: "bg-danger", warning: "bg-warn" };

function Step({ when, dot, name, detail, end }: { when: string; dot: string; name: string; detail?: string | undefined; end?: boolean | undefined }) {
  return (
    <li className="flex h-8 items-center gap-3">
      <span className={cn("w-24 shrink-0 truncate", end ? "text-danger" : "text-dim")}>{when}</span>
      <span className={cn("size-2 shrink-0 rounded-full", dot)} />
      <span title={name} className="max-w-[60%] shrink-0 truncate font-medium">
        {name}
      </span>
      {detail && (
        <span className="truncate text-muted" title={detail}>
          {detail}
        </span>
      )}
    </li>
  );
}

/** `{ level: 12, item: "lantern" }` → "level 12, item lantern". */
function propsText(props: Record<string, unknown>): string {
  return Object.entries(props)
    .map(([k, v]) => `${k} ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
}

const STEPS = 10;
export type Crumb = { name: string; ts: string; level?: string | undefined; message?: string | undefined; props?: Record<string, unknown> | undefined };
type Props = { title: string; crumbs: Crumb[]; at: Date; end: { when: string; name: string; detail?: string | undefined; bad?: boolean } };

/** What the player did in the lead-up to something, ending with the thing itself. */
export function StepsBefore({ title, crumbs, at, end }: Props) {
  const [all, setAll] = useState(false);
  const steps = crumbs.map((b) => ({ ...b, before: at.getTime() - new Date(b.ts).getTime() })).sort((a, b) => b.before - a.before);
  const shown = all ? steps : steps.slice(-STEPS);
  const hidden = steps.length - shown.length;
  return (
    <Block title={title}>
      {steps.length === 0 ? (
        <p className="text-muted">The game didn't send what the player did before this.</p>
      ) : (
        <>
          {hidden > 0 && <MoreButton onClick={() => setAll(true)}>{`Show ${hidden} earlier ${hidden === 1 ? "step" : "steps"}`}</MoreButton>}
          <ol>
            {shown.map((b, i) => (
              <Step
                key={i}
                when={beforeText(b.before)}
                dot={LEVEL_DOT[b.level ?? ""] ?? "bg-faint"}
                name={b.name}
                detail={[b.message, b.props && propsText(b.props)].filter(Boolean).join(", ") || undefined}
              />
            ))}
            <Step when={end.when} dot={end.bad ? "bg-danger" : "bg-fg"} name={end.name} detail={end.detail} end={end.bad} />
          </ol>
        </>
      )}
    </Block>
  );
}
