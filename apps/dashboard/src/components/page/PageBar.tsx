import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Slots = {
  crumb: HTMLElement | null;
  actions: HTMLElement | null;
  setCrumb: (el: HTMLElement | null) => void;
  setActions: (el: HTMLElement | null) => void;
};
const SlotContext = createContext<Slots | null>(null);

/** Lets a page put things in the top bar, which the app shell draws. */
export function PageBarProvider({ children }: { children: ReactNode }) {
  const [crumb, setCrumb] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const slots = useMemo(() => ({ crumb, actions, setCrumb, setActions }), [crumb, actions]);
  return <SlotContext value={slots}>{children}</SlotContext>;
}

/** The two places in the top bar a page can fill. Used once, by the shell. */
export function PageBarSlots() {
  const slots = useContext(SlotContext);
  return (
    <>
      <div ref={slots?.setCrumb} data-crumb className="flex min-w-0 whitespace-nowrap items-center gap-2" />
      <div ref={slots?.setActions} className="ml-auto flex shrink-0 items-center gap-1" />
    </>
  );
}

/** What the current page adds to the top bar: where you are inside the section, and its actions. */
export function PageBar({ crumb, actions }: { crumb?: ReactNode; actions?: ReactNode }) {
  const slots = useContext(SlotContext);
  return (
    <>
      {crumb && slots?.crumb && createPortal(crumb, slots.crumb)}
      {actions && slots?.actions && createPortal(actions, slots.actions)}
    </>
  );
}
