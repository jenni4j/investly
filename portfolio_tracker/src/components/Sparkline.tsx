const WIDTH = 104;
const HEIGHT = 32;
const INSET = 2;

/** A small line of recent closing prices. Decorative: the numbers beside it carry the detail. */
export default function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-muted">—</span>;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values
    .map((value, i) => {
      const x = INSET + (i / (values.length - 1)) * (WIDTH - 2 * INSET);
      const y = HEIGHT - INSET - ((value - min) / range) * (HEIGHT - 2 * INSET);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const up = values[values.length - 1] >= values[0];

  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className={up ? "text-up" : "text-down"}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
