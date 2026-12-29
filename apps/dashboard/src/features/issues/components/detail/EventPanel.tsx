import { Block } from "../../../../components/page/Block.tsx";
import { CopyButton } from "../../../../components/ui/index.ts";
import { cn } from "../../../../lib/cn.ts";
import { chDate, formatAgo, platformName } from "../../../../lib/format.ts";
import type { IssueEvent, IssueEventSummary } from "../../api/use-issue-events.ts";
import { StepsBefore } from "./Steps.tsx";
import { parseStack } from "../../text/stack.ts";

const PAGE = 25; // The API returns the newest 25.

type NavProps = { events: IssueEventSummary[]; index: number; onIndex: (i: number) => void };

function Arrow({ label, d, disabled, onClick }: { label: string; d: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 items-center justify-center rounded-md text-soft outline-none hover:bg-hover hover:text-fg focus-visible:ring-2 focus-visible:ring-muted/60 disabled:pointer-events-none disabled:text-faint"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
      </svg>
    </button>
  );
}

/** Which occurrence the page shows, newest first, with arrows to step through them. */
export function EventNavigator({ events, index, onIndex }: NavProps) {
  const current = events[index];
  const where = current && [current.deviceModel || platformName(current.platform), `version ${current.build}`].join(", ");
  return (
    <div className="flex min-h-11 items-center gap-3 rounded-[10px] border border-border bg-raised py-1.5 pr-2 pl-4">
      {current && (
        <p className="flex min-w-0 flex-1 gap-3">
          <span className="shrink-0 font-medium">
            {index === 0 ? "Latest, " : ""}
            {formatAgo(chDate(current.occurredAt))}
          </span>
          <span className="truncate text-muted">{where}</span>
        </p>
      )}
      <span className="shrink-0 text-dim">
        {index + 1} of {events.length}
        {events.length === PAGE ? "+" : ""}
      </span>
      <div className="flex">
        <Arrow label="Newer" d="M9.5 5l-3 3 3 3" disabled={index === 0} onClick={() => onIndex(index - 1)} />
        <Arrow label="Older" d="M6.5 5l3 3-3 3" disabled={index >= events.length - 1} onClick={() => onIndex(index + 1)} />
      </div>
    </div>
  );
}

/** Function and place side by side; the raw text when any line can't be split that way. */
export function StackTrace({ event }: { event: IssueEvent }) {
  if (!event.stack.trim()) {
    return (
      <Block title="Where in the code">
        <p className="text-muted">The game didn't send a stack trace with this.</p>
      </Block>
    );
  }
  const parsed = parseStack(event.stack, `${event.type}: ${event.message}`);
  return (
    <Block title="Where in the code" action={<CopyButton text={event.stack} label="Copy" className="-mr-2" />}>
      <div tabIndex={0} aria-label="Stack trace" className="max-h-96 overflow-auto rounded-[10px] border border-border bg-bg px-4 py-2.5 font-mono text-[13px] leading-[26px] outline-none focus-visible:border-muted">
        {parsed ? (
          <>
            {parsed.intro.map((text, i) => (
              <p key={i} className="whitespace-nowrap text-dim">
                {text}
              </p>
            ))}
            <ol className="grid w-max min-w-full grid-cols-[fit-content(340px)_1fr] gap-x-6">
              {parsed.lines.map((l, i) => (
                <li key={i} className="contents">
                  <span title={l.fn} className={cn("min-w-32 truncate", i === 0 ? "text-fg" : "text-soft")}>
                    {l.fn}
                  </span>
                  <span className="whitespace-nowrap text-dim">{l.at}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <pre className="font-mono whitespace-pre text-soft">{event.stack}</pre>
        )}
      </div>
    </Block>
  );
}

const END: Record<string, string> = { crash: "Crash", error: "Error", message: "Message" };

export function Breadcrumbs({ event }: { event: IssueEvent }) {
  return (
    <StepsBefore
      title={event.kind === "crash" ? "Just before it crashed" : "Just before it happened"}
      crumbs={event.breadcrumbs}
      at={chDate(event.occurredAt)}
      end={{ when: END[event.kind] ?? "Error", name: event.type, detail: event.message, bad: true }}
    />
  );
}
