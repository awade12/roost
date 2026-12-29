import type { ReactNode } from "react";
import { formatNumber } from "../../../lib/format.ts";
import type { AiData, AiTemplate } from "../api/use-ai.ts";
import { UsageTable } from "./UsageTable.tsx";

const Code = ({ children }: { children: ReactNode }) => <code className="font-mono text-xs text-soft">{children}</code>;

/** Prompts are edited here. Decisions and speech live in roost.config and are synced with `roost push`. */
export function Templates({ data, onEdit }: { data: AiData; onEdit: ((t: AiTemplate) => void) | undefined }) {
  const usage = new Map(data.usage.byTemplate.map((u) => [u.template, u]));
  return (
    <>
      <UsageTable
        title="Prompts"
        volume={{ label: "Tokens in / out", of: (u) => `${formatNumber(u.tokensIn)} / ${formatNumber(u.tokensOut)}` }}
        rows={data.templates.map((t) => ({
          ...t,
          detail: [t.model, t.fallbackModels.length > 0 && `then ${t.fallbackModels.join(", ")}`].filter(Boolean).join(", "),
          usage: usage.get(t.name),
          onEdit: onEdit && (() => onEdit(t)),
        }))}
        empty={
          <>
            The game asks for a prompt by name, like <Code>roost.ai("coach_chat", vars)</Code>. The prompt and its model live here, so you can change them without an update.
          </>
        }
      />
      <UsageTable
        title="Decisions"
        rows={data.decisions.map((d) => ({ ...d, detail: `${d.model}, answers ${Object.keys(d.questions).join(", ")}`, usage: usage.get(d.name) }))}
        empty={
          <>
            To sort or score something, like <Code>roost.decide("message_kind", {"{ message }"})</Code>. Add <Code>decisions</Code> to roost.config and run <Code>roost push</Code>.
          </>
        }
      />
      <UsageTable
        title="Speech"
        // Speech is billed by the character; the API counts those as tokens in.
        volume={{ label: "Characters", of: (u) => formatNumber(u.tokensIn) }}
        rows={data.speech.map((s) => ({ ...s, detail: `${s.model}, ${s.format}, up to ${formatNumber(s.maxChars)} characters, voices ${s.voices.join(", ")}`, usage: usage.get(s.name) }))}
        empty={
          <>
            To say a line out loud, like <Code>roost.speak("narrator", text, {"{ voice }"})</Code>. Add <Code>speech</Code> to roost.config and run <Code>roost push</Code>.
          </>
        }
      />
    </>
  );
}
