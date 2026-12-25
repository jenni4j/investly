import { formatPercent } from "../lib/utils";

interface PriceChangeProps {
  percent: number | null;
  /** Spells the change out, e.g. "Up 1.40% today". Without it, shows just the arrow and number. */
  suffix?: string;
  /** Leaves out the coloured background. */
  plain?: boolean;
}

/** Always has an arrow, and says "up" or "down" to screen readers, so the meaning never depends on colour alone. */
export default function PriceChange({ percent, suffix, plain = false }: PriceChangeProps) {
  if (percent === null) return <span className="text-muted">{suffix ? `Change ${suffix}: not available` : "—"}</span>;

  const rounded = Math.round(percent * 100) / 100;
  if (rounded === 0) return <span className="text-muted">{suffix ? `No change ${suffix}` : "0.00%"}</span>;

  const up = rounded > 0;
  const pill = suffix || plain ? "" : `inline-block rounded-full px-2.5 py-0.5 ${up ? "bg-up-soft" : "bg-down-soft"}`;
  return (
    <span className={`whitespace-nowrap tabular-nums ${up ? "text-up" : "text-down"} ${pill}`}>
      <span aria-hidden="true" className="text-[0.7em]">{up ? "▲" : "▼"} </span>
      <span className="font-semibold">
        <span className={suffix ? "" : "sr-only"}>{up ? "Up " : "Down "}</span>
        {formatPercent(Math.abs(rounded)).slice(1)}
      </span>
      {suffix && ` ${suffix}`}
    </span>
  );
}
