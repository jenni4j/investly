import { useId } from "react";
import { percentChange } from "../lib/utils";
import PriceChange from "./PriceChange";

const WIDTH = 112;
const HEIGHT = 34;
const INSET = 4;

/** The last month of closing prices as a small line, with the overall change written underneath. */
export default function Sparkline({ values }: { values: number[] }) {
  const gradient = useId();
  if (values.length < 2) return <span className="text-muted">—</span>;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((value, i) => [
    INSET + (i / (values.length - 1)) * (WIDTH - 2 * INSET),
    HEIGHT - INSET - ((value - min) / range) * (HEIGHT - 2 * INSET),
  ]);
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [endX, endY] = points[points.length - 1];
  const first = values[0];
  const last = values[values.length - 1];

  return (
    <div className="inline-block">
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className={last >= first ? "text-up" : "text-down"}>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <polygon points={`${INSET},${HEIGHT} ${line} ${endX},${HEIGHT}`} fill={`url(#${gradient})`} />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={endX} cy={endY} r="3.5" fill="currentColor" />
      </svg>
      <PriceChange percent={percentChange(first, last)} plain />
    </div>
  );
}
