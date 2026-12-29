import { EmptyState } from "../../components/ui/index.ts";

/** Placeholder for sections that are designed but not built yet. */
export function ComingSoonPage({ title, blurb }: { title: string; blurb: string }) {
  return <EmptyState title={`${title} is coming`}>{blurb}</EmptyState>;
}
