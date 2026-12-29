import { cn } from "../../../lib/cn.ts";

type Props = { error: Error; onRetry?: () => void; className?: string };

/** Something didn't load or save: what happened, in plain words, and a way to try again. */
export function ErrorNote({ error, onRetry, className }: Props) {
  // fetch throws a TypeError ("Failed to fetch", worded differently per browser) when nothing answers.
  const message = error instanceof TypeError ? "Can't reach Roost. Check your connection." : error.message;
  return (
    <p role="alert" className={cn("flex flex-wrap items-baseline gap-x-3 text-danger", className)}>
      {message}
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-medium text-soft underline-offset-2 hover:text-fg hover:underline">
          Try again
        </button>
      )}
    </p>
  );
}
