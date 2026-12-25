import { formatPercent } from "../lib/utils";

/** Says "Up" or "Down" and shows an arrow, so the meaning never depends on colour alone. */
export default function PriceChange({ percent, suffix }: { percent: number | null; suffix: string }) {
  if (percent === null) return <span className="text-gray-600">Change {suffix}: not available</span>;

  const rounded = Math.round(percent * 100) / 100;
  if (rounded === 0) return <span className="text-gray-700">No change {suffix}</span>;

  const up = rounded > 0;
  return (
    <span className={up ? "text-green-800" : "text-red-700"}>
      <span aria-hidden="true">{up ? "▲" : "▼"} </span>
      <span className="font-semibold">{up ? "Up" : "Down"} {formatPercent(Math.abs(rounded)).slice(1)}</span> {suffix}
    </span>
  );
}
