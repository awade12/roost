import { cn } from "../../../lib/cn.ts";
import { formatNumber, formatShortDay } from "../../../lib/format.ts";
import type { RetentionData } from "../api/use-retention.ts";

/** Phones have room for four columns: the next day, a week, two weeks and a month. */
const roomy = (day: number) => (day === 2 || day === 3) && "max-sm:hidden";

/**
 * One hue: the share that came back sets how strong the yolk is, kept dark enough for the text on
 * it. The value is printed too, so color is never the only signal.
 */
function Cell({ day, retained, size }: { day: number; retained: number | undefined; size: number }) {
  if (retained === undefined || size === 0) return <td className={cn("h-8", roomy(day))} title="Not that many days ago yet" />;
  const share = retained / size;
  return (
    <td className={cn("h-8 px-0.5", roomy(day))} title={`${formatNumber(retained)} of ${formatNumber(size)}`}>
      <div className="flex h-7 items-center justify-center rounded" style={{ backgroundColor: `color-mix(in srgb, var(--color-chart) ${Math.round(4 + share * 40)}%, transparent)` }}>
        {(share * 100).toFixed(share < 0.1 && share > 0 ? 1 : 0)}%
      </div>
    </td>
  );
}

export function CohortGrid({ data }: { data: RetentionData }) {
  // A column nobody has reached yet would only be an empty stripe.
  const offsets = data.days.filter((d) => d > 0 && data.cohorts.some((c) => c.size > 0 && c.retained[d] !== undefined));
  return (
    <table className="w-full table-fixed border-separate border-spacing-y-0.5">
      <caption className="sr-only">Share of players back after so many days, by the day they started</caption>
      <thead>
        <tr className="h-8 text-dim [&>th]:font-normal">
          <th className="w-16 text-left sm:w-20">Started</th>
          <th className="w-14 pr-3 text-right sm:w-20">People</th>
          {offsets.map((d) => (
            <th key={d} className={cn("text-center", roomy(d))}>
              {d === 1 ? "1 day" : `${d} days`}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.cohorts.map((c) => (
          <tr key={c.day}>
            <td className="truncate text-muted">{formatShortDay(c.day)}</td>
            <td className="truncate pr-3 text-right">{formatNumber(c.size)}</td>
            {offsets.some((d) => c.retained[d] !== undefined) ? (
              offsets.map((d) => <Cell key={d} day={d} retained={c.retained[d]} size={c.size} />)
            ) : (
              // Runs over the empty columns beside it. A colSpan would also count the ones hidden on phones.
              <td className="h-8 overflow-visible pl-1 whitespace-nowrap text-dim">Too early to say</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
