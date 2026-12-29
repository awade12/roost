import { ListHeading } from "../../../components/page/Block.tsx";
import { cn } from "../../../lib/cn.ts";
import { formatAgo, formatCount } from "../../../lib/format.ts";
import type { Flag } from "../api/use-flags.ts";

const TYPE: Record<Flag["type"], string> = { boolean: "On or off", string: "Text", number: "Number", json: "JSON" };

function text(flag: Flag, value: unknown): string {
  if (flag.type === "boolean") return value ? "On" : "Off";
  return flag.type === "json" ? JSON.stringify(value) : String(value);
}

/** Who gets something else than everyone: "25% get On", "2 players set by hand". */
function others(flag: Flag): string {
  const byHand = Object.keys(flag.overrides).length;
  return [flag.rollout && `${flag.rollout.percent}% get ${text(flag, flag.rollout.value)}`, byHand > 0 && `${formatCount(byHand, "player")} set by hand`].filter(Boolean).join(", ");
}

function Row({ flag }: { flag: Flag }) {
  const value = text(flag, flag.value);
  const rest = others(flag);
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium" title={flag.key}>
          {flag.key}
        </span>
        <span className="truncate text-muted">{flag.description || TYPE[flag.type]}</span>
        {rest && <span className="truncate text-muted lg:hidden">{rest}</span>}
      </span>
      <span className="flex max-w-[40%] items-center justify-end gap-2 sm:w-44 sm:max-w-none sm:justify-start sm:shrink-0" title={value}>
        {flag.type === "boolean" && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", flag.value ? "bg-ok" : "bg-faint")} />}
        <span className="truncate font-medium">{value}</span>
      </span>
      <span className="hidden w-72 shrink-0 items-center gap-2.5 lg:flex" title={rest}>
        {flag.rollout && (
          <span className="flex h-1.5 w-12 shrink-0 rounded-full bg-edge">
            <span className="rounded-full bg-muted" style={{ width: `${flag.rollout.percent}%` }} />
          </span>
        )}
        <span className={cn("truncate", rest ? "text-muted" : "text-faint")}>{rest || "No one"}</span>
      </span>
      <span className="hidden w-24 shrink-0 text-right text-dim sm:block" title="Last changed">
        {formatAgo(flag.updatedAt)}
      </span>
    </>
  );
}

const row = "flex w-full items-center gap-4 px-5 py-2.5 text-left";

/** Each flag on one line: what everyone gets, and who gets something else. Viewers can't open them. */
export function FlagList({ flags, onOpen }: { flags: Flag[]; onOpen: ((f: Flag) => void) | undefined }) {
  return (
    <section>
      <ListHeading
        title="Flags"
        note={flags.length}
        columns={
          <>
            <span className="text-right sm:w-44 sm:text-left">Everyone gets</span>
            <span className="hidden w-72 lg:block">Who gets something else</span>
            <span className="hidden w-24 text-right sm:block">Changed</span>
          </>
        }
      />
      <ul>
        {flags.map((f) => (
          <li key={f.id} className="border-b border-border">
            {onOpen ? (
              <button type="button" onClick={() => onOpen(f)} className={cn(row, "outline-none hover:bg-hover/60 focus-visible:bg-hover")}>
                <Row flag={f} />
              </button>
            ) : (
              <div className={row}>
                <Row flag={f} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
