import { useState, type FormEvent } from "react";
import {
  Button,
  Chip,
  Dialog,
  ErrorNote,
  Field,
  Input,
  Segmented,
  Select,
  Switch,
} from "../../../components/ui/index.ts";
import type { Environment } from "../../studio/index.ts";
import {
  useSaveRule,
  type AlertRule,
  type IssueKind,
  type RuleForm,
  type Trigger,
} from "../api/use-alerts.ts";
import type { AlertChannel } from "../api/use-channels.ts";
import { KIND_LABEL } from "../rule-text.ts";

const TRIGGERS: { value: Trigger; label: string }[] = [
  { value: "new_issue", label: "It's new" },
  { value: "regression", label: "It's back" },
  { value: "spike", label: "It spikes" },
];
const TRIGGER_HELP: Record<Trigger, string> = {
  new_issue: "Once, the first time a problem shows up.",
  regression: "Each time something you marked as fixed happens again.",
  spike: "When the same problem happens many times in a short while.",
};
const KINDS: IssueKind[] = ["crash", "error", "message"];

function blank(envs: Environment[], channels: AlertChannel[]): RuleForm {
  const prod = envs.find((e) => e.name === "production") ?? envs[0];
  return {
    name: "",
    environmentId: prod?.id ?? "",
    trigger: "new_issue",
    kinds: ["crash", "error"],
    threshold: 50,
    windowMinutes: 60,
    cooldownMinutes: 60,
    channelIds: channels.slice(0, 1).map((c) => c.id),
    enabled: true,
  };
}

type Props = {
  gameId: string;
  rule: AlertRule | null;
  environments: Environment[];
  channels: AlertChannel[];
  onClose: () => void;
};

/** Create or edit a rule. Mounted only while open, so it starts from the rule each time. */
export function RuleDialog({ gameId, rule, environments, channels, onClose }: Props) {
  const [form, setForm] = useState<RuleForm>(rule ? { ...rule } : blank(environments, channels));
  const save = useSaveRule(gameId);
  const set = (patch: Partial<RuleForm>) => setForm((f) => ({ ...f, ...patch }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      { id: rule?.id ?? null, form: { ...form, name: form.name.trim() } },
      { onSuccess: onClose },
    );
  };
  const ready =
    form.name.trim() && form.environmentId && form.kinds.length > 0 && form.channelIds.length > 0;

  return (
    <Dialog
      open
      onClose={onClose}
      title={rule ? "Edit alert" : "New alert"}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" form="rule-form" disabled={!ready || save.isPending}>
            {save.isPending ? "Saving…" : rule ? "Save alert" : "Create alert"}
          </Button>
        </>
      }
    >
      <form id="rule-form" onSubmit={submit} className="flex flex-col gap-4">
        <RuleFields form={form} set={set} environments={environments} channels={channels} />
        {save.error && <ErrorNote error={save.error} />}
      </form>
    </Dialog>
  );
}

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

type FieldsProps = {
  form: RuleForm;
  set: (patch: Partial<RuleForm>) => void;
  environments: Environment[];
  channels: AlertChannel[];
};

function RuleFields({ form, set, environments, channels }: FieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
        <Field label="Name">
          <Input
            autoFocus
            value={form.name}
            placeholder="New crashes in production"
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field group label="Environment">
          <Select
            aria-label="Environment"
            value={form.environmentId}
            options={environments.map((e) => ({ value: e.id, label: e.name }))}
            onChange={(environmentId) => set({ environmentId })}
          />
        </Field>
      </div>
      <Field group label="When" hint={TRIGGER_HELP[form.trigger]}>
        <Segmented
          label="Trigger"
          options={TRIGGERS}
          value={form.trigger}
          onChange={(trigger) => set({ trigger })}
        />
      </Field>
      {form.trigger === "spike" && <SpikeFields form={form} set={set} />}
      <Targets form={form} set={set} channels={channels} />
    </>
  );
}

/** Which issue kinds count, and which channels hear about it. */
function Targets({ form, set, channels }: Omit<FieldsProps, "environments">) {
  return (
    <>
      <Field group label="Which problems">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <Chip
              key={k}
              on={form.kinds.includes(k)}
              onClick={() => set({ kinds: toggle(form.kinds, k) })}
            >
              {KIND_LABEL[k]}
            </Chip>
          ))}
        </div>
      </Field>
      <Field
        group
        label="Tell"
        hint={
          channels.length === 0 ? "Add a channel in Settings, under Integrations, first." : undefined
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {channels.map((c) => (
            <Chip
              key={c.id}
              on={form.channelIds.includes(c.id)}
              onClick={() => set({ channelIds: toggle(form.channelIds, c.id) })}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">On</span>
        <Switch hideLabel label="On" checked={form.enabled} onChange={(enabled) => set({ enabled })} />
      </div>
    </>
  );
}

function SpikeFields({ form, set }: { form: RuleForm; set: (patch: Partial<RuleForm>) => void }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-3">
      <Field label="Happens">
        <Input
          type="number"
          min={1}
          inputClassName="text-right"
          suffix="times"
          value={form.threshold}
          onChange={(e) => set({ threshold: Number(e.target.value) })}
        />
      </Field>
      <Field label="Within">
        <Input
          type="number"
          min={5}
          max={1440}
          inputClassName="text-right"
          suffix="min"
          value={form.windowMinutes}
          onChange={(e) => set({ windowMinutes: Number(e.target.value) })}
        />
      </Field>
      <Field label="Then quiet for">
        <Input
          type="number"
          min={5}
          inputClassName="text-right"
          suffix="min"
          value={form.cooldownMinutes}
          onChange={(e) => set({ cooldownMinutes: Number(e.target.value) })}
        />
      </Field>
    </div>
  );
}
