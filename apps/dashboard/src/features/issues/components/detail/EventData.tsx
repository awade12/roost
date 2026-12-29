import { Link } from "@tanstack/react-router";
import { Block } from "../../../../components/page/Block.tsx";
import { Facts, factsOf, Files } from "../../../../components/page/Facts.tsx";
import { CopyButton } from "../../../../components/ui/index.ts";
import { platformName } from "../../../../lib/format.ts";
import type { IssueEvent } from "../../api/use-issue-events.ts";

/** Everything else the SDK attached to one event: player, device, tags, contexts, extra, files. */
export function EventData({ event }: { event: IssueEvent }) {
  const extra = Object.keys(event.extra).length ? JSON.stringify(event.extra, null, 2) : null;
  const player = (
    <Link to="/players/$playerId" params={{ playerId: event.playerId }} className="text-fg underline-offset-2 hover:underline">
      {event.playerId}
    </Link>
  );
  return (
    <>
      <Block title={`About this ${event.kind}`} action={<CopyButton text={event.id} label="Copy ID" className="-mr-2" />}>
        <Facts
          entries={[
            ["Player", player],
            ["Session", event.sessionId],
            ["Device", event.deviceModel || "Not sent"],
            ["System", `${platformName(event.platform)} ${event.osVersion}`.trim()],
            ["Severity", event.level || event.kind],
            ["Version", event.build],
            ...Object.entries(event.tags),
          ]}
        />
        {event.attachments.length > 0 && <Files files={event.attachments} />}
      </Block>
      {Object.entries(event.contexts).map(([name, values]) => (
        <Block key={name} title={name}>
          <Facts entries={factsOf(values)} />
        </Block>
      ))}
      {extra && (
        <Block title="Extra data" action={<CopyButton text={extra} label="Copy" className="-mr-2" />}>
          <pre className="max-h-80 overflow-auto rounded-[10px] border border-border bg-bg px-4 py-3 font-mono text-xs leading-5 text-soft">{extra}</pre>
        </Block>
      )}
    </>
  );
}
