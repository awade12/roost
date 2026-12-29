import type { ReactNode } from "react";
import { Button } from "../actions/Button.tsx";
import { ErrorNote } from "../display/ErrorNote.tsx";

type GroupProps = { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode };

/** Settings that belong together: a title and what they're for, then a box with a row for each. Side by side on wide windows. */
export function SettingsGroup({ title, description, action, children }: GroupProps) {
  return (
    <section className="grid min-w-0 grid-cols-1 gap-3 min-[1180px]:grid-cols-[264px_minmax(0,1fr)] min-[1180px]:gap-x-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 min-[1180px]:flex-col min-[1180px]:flex-nowrap min-[1180px]:items-start min-[1180px]:justify-start min-[1180px]:gap-y-3 min-[1180px]:pt-3">
        <div className="flex min-w-0 max-w-full flex-[1_1_240px] flex-col gap-0.5 min-[1180px]:flex-none">
          <h2 className="text-[15px] leading-[22px] font-semibold break-words">{title}</h2>
          {description && <p className="text-pretty text-muted">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
      </header>
      <div className="flex flex-col min-w-0 divide-y divide-border self-start rounded-[10px] border border-border bg-raised">{children}</div>
    </section>
  );
}

/** One setting: name and help on the left, control on the right (below it when there's no room). */
export function SettingRow({ label, description, children }: { label: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-3">
      <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
        <span className="font-medium">{label}</span>
        {description && <span className="text-pretty text-muted">{description}</span>}
      </div>
      {children && <div className="flex max-w-full flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

type SaveBarProps = { dirty: boolean; pending: boolean; saved: boolean; error: Error | null; onReset: () => void; label?: string };

/** Shown under a form: Save only lights up when something changed. */
export function SaveBar({ dirty, pending, saved, error, onReset, label = "Save changes" }: SaveBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 px-4 py-3">
      {error && <ErrorNote error={error} className="mr-auto" />}
      {!error && saved && !dirty && <span className="text-muted">Saved</span>}
      {dirty && (
        <Button type="button" variant="ghost" onClick={onReset} disabled={pending}>
          Discard
        </Button>
      )}
      <Button variant="primary" disabled={!dirty || pending}>
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

/** "Default" next to a field, or a way back to it, so changed values are easy to spot and undo. */
export function DefaultHint({ value, current, onReset }: { value: string | number; current: string | number; onReset: () => void }) {
  if (value === current) return <span className="text-dim">Default</span>;
  return (
    <button type="button" className="font-medium text-muted hover:text-fg" onClick={onReset}>
      Reset to {value}
    </button>
  );
}
