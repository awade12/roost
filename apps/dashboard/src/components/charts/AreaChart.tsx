import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatCompact, formatHour, formatLongDay, formatLongHour, formatNumber, formatShortDay } from "../../lib/format.ts";
import { smoothPath } from "./path.ts";
import { fitLabel, labelsCollide, labelSpan, xLabelIndexes, yTicks } from "./scale.ts";
import { useWidth } from "./use-width.ts";

/** `day` is "YYYY-MM-DD" for daily charts, or an ISO timestamp for hourly ones. */
type Point = { day: string; value: number };
type Unit = "day" | "hour";
const SHORT: Record<Unit, (k: string) => string> = { day: formatShortDay, hour: formatHour };
const LONG: Record<Unit, (k: string) => string> = { day: formatLongDay, hour: (k) => `${formatLongHour(k)} UTC` };
type Props = {
  data: Point[];
  /** What the value is, for the tooltip and the screen-reader table. */
  label: string;
  /** Draw the last segment dashed: the last day is still in progress. */
  partialLast?: boolean;
  height?: number;
  /** Buckets are days (default) or hours. */
  unit?: Unit;
  /** A dashed line on one day, e.g. when a version came out. Ignored if the day isn't in the data. */
  marker?: { day: string; label: string } | undefined;
  /** A bar for each bucket instead of a line, for counts that are often zero. */
  bars?: boolean;
};

const PAD = { top: 12, right: 6, bottom: 28, left: 40 };

/** Pixel mapping for one chart size. */
function geometry(data: Point[], width: number, height: number, bars: boolean) {
  const ticks = yTicks(Math.max(...data.map((d) => d.value), 1));
  const top = ticks.at(-1) ?? 1;
  const plotW = Math.max(width - PAD.left - PAD.right, 0);
  const plotH = height - PAD.top - PAD.bottom;
  const band = plotW / Math.max(data.length, 1);
  const x = (i: number) => (bars ? PAD.left + (i + 0.5) * band : PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  return { ticks, plotW, plotH, band, x, y };
}
type Geo = ReturnType<typeof geometry>;

type AxesProps = { data: Point[]; geo: Geo; width: number; height: number; unit: Unit; partialLast: boolean; marker: { index: number; label: string } | null };

function Axes({ data, geo, width, height, unit, partialLast, marker }: AxesProps) {
  const last = data.length - 1;
  const text = (i: number) => (i === last && partialLast && unit === "day" ? "Today so far" : SHORT[unit](data[i]?.day ?? ""));
  const note = marker && fitLabel(marker.label, geo.x(marker.index), PAD.left, width);
  const dates = xLabelIndexes(data.length, width < 480 ? 3 : 5)
    .map((i) => ({ i, text: text(i), x: i === last ? width : geo.x(i), anchor: i === 0 ? ("start" as const) : i === last ? ("end" as const) : ("middle" as const) }))
    // The marker says more than a date, so dates make room for it.
    .filter((d) => !note || !labelsCollide(labelSpan(d.text, d.x, d.anchor), labelSpan(note.text, note.x, "middle")));
  return (
    <>
      {geo.ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={width} y1={geo.y(t)} y2={geo.y(t)} className="stroke-border" />
          <text x={0} y={geo.y(t) + 4} className="fill-dim text-xs">
            {formatCompact(t)}
          </text>
        </g>
      ))}
      {dates.map((d) => (
        <text key={d.i} x={d.x} y={height - 6} textAnchor={d.anchor} className="fill-dim text-xs">
          {d.text}
        </text>
      ))}
      {marker && note && (
        <>
          <line x1={geo.x(marker.index)} x2={geo.x(marker.index)} y1={0} y2={geo.y(0)} strokeDasharray="3 3" className="stroke-faint" />
          <text x={note.x} y={height - 6} textAnchor="middle" className="fill-fg text-xs">
            {note.text}
          </text>
        </>
      )}
    </>
  );
}

function Series({ data, geo, partialLast }: { data: Point[]; geo: Geo; partialLast: boolean }) {
  const points = data.map((d, i) => [geo.x(i), geo.y(d.value)] as const);
  const partial = partialLast && points.length > 1;
  const solid = partial ? points.slice(0, -1) : points;
  const [from, to] = points.slice(-2);
  const line = smoothPath(solid);
  return (
    <>
      <path d={`${line} V${geo.y(0)} H${geo.x(0)} Z`} className="fill-chart opacity-[0.06]" />
      <path d={line} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-chart" />
      {partial && from && to && (
        <>
          <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} strokeWidth="1.5" strokeDasharray="2 4" strokeLinecap="round" className="stroke-chart" />
          <circle cx={to[0]} cy={to[1]} r="4" strokeWidth="2" className="fill-panel stroke-chart" />
        </>
      )}
    </>
  );
}

function Bars({ data, geo, partialLast }: { data: Point[]; geo: Geo; partialLast: boolean }) {
  const width = Math.min(Math.max(geo.band * 0.6, 2), 24);
  return data.map(
    (d, i) =>
      d.value > 0 && (
        <rect key={d.day} x={geo.x(i) - width / 2} y={geo.y(d.value)} width={width} height={geo.y(0) - geo.y(d.value)} rx={Math.min(width / 4, 3)} className={partialLast && i === data.length - 1 ? "fill-chart opacity-50" : "fill-chart"} />
      ),
  );
}

function Tooltip({ point, left, flip, partial, unit }: { point: Point; left: number; flip: boolean; partial: boolean; unit: Unit }) {
  return (
    <div
      className="pointer-events-none absolute top-1 rounded-md border border-edge bg-raised px-2.5 py-1.5 shadow-lg"
      // Position follows the pointer, so it can't be a static Tailwind class.
      style={{ left, transform: `translateX(${flip ? "calc(-100% - 10px)" : "10px"})` }}
    >
      <p className="text-sm font-semibold">{formatNumber(point.value)}</p>
      <p className="text-xs text-muted">
        {LONG[unit](point.day)}
        {partial ? " so far" : ""}
      </p>
    </div>
  );
}

/** Single-series daily chart, an area or bars, with a crosshair + tooltip (pointer and arrow keys). */
export function AreaChart({ data, label, partialLast = false, height = 220, unit = "day", marker, bars = false }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const geo = geometry(data, width, height, bars);
  const last = data.length - 1;
  const markerIndex = marker ? data.findIndex((d) => d.day === marker.day) : -1;
  const clamp = (i: number) => Math.min(Math.max(i, 0), last);
  const pick = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    setHover(clamp(bars ? Math.floor(share * data.length) : Math.round(share * last)));
  };
  const step = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setHover((h) => clamp((h ?? last) + (e.key === "ArrowLeft" ? -1 : 1)));
  };
  const point = hover === null ? undefined : data[hover];

  return (
    <div ref={ref} className="relative outline-none focus-visible:ring-1 focus-visible:ring-muted" tabIndex={0} aria-label={`${label} chart. Use the arrow keys to read values.`} onKeyDown={step} onBlur={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} className="block" aria-hidden>
          <Axes data={data} geo={geo} width={width} height={height} unit={unit} partialLast={partialLast} marker={marker && markerIndex >= 0 ? { index: markerIndex, label: marker.label } : null} />
          {bars ? <Bars data={data} geo={geo} partialLast={partialLast} /> : <Series data={data} geo={geo} partialLast={partialLast} />}
          {point && hover !== null && (
            <>
              <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={geo.y(0)} className="stroke-faint" />
              {!bars && <circle cx={geo.x(hover)} cy={geo.y(point.value)} r="4" strokeWidth="2" className="fill-chart stroke-panel" />}
            </>
          )}
          <rect x={PAD.left} y={PAD.top} width={geo.plotW} height={geo.plotH} fill="transparent" onPointerMove={pick} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {point && hover !== null && <Tooltip point={point} left={geo.x(hover)} flip={hover > data.length / 2} partial={partialLast && hover === last} unit={unit} />}
      <table className="sr-only">
        <caption>{label} by {unit}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{d.day}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
