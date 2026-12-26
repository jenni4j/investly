/** Example closing prices, as heights from 0 (bottom) to 100 (top). Not a real stock. */
const PRICES = [50, 57, 54, 64, 60, 71, 78, 74, 84, 80, 91, 87, 95, 100, 93, 88, 94, 82, 72, 77, 63, 50, 55, 38, 24, 15, 5, 0, 6, 13, 25, 21, 34, 42];

const LOW = PRICES.indexOf(Math.min(...PRICES));
/** Two closes after the low: the day a "stops dropping two days in a row" alert is met. */
const EMAIL_DAY = LOW + 2;

const x = (day: number) => (day / (PRICES.length - 1)) * 100;
// Leaves room for the line's thickness at the top and the label at the bottom.
const y = (price: number) => 70 - price * 0.66;

const points = PRICES.map((price, day) => `${x(day).toFixed(2)},${y(price).toFixed(2)}`);

/** Decoration for the signed-out pages: a price that falls, turns, and the moment the email goes out. */
export default function TurningPointChart() {
  return (
    <div aria-hidden="true" className="relative h-36 sm:h-[clamp(9rem,32dvh,22rem)] shrink-0 overflow-hidden">
      {/* Narrow screens show only the right-hand end, so the turn stays easy to see. */}
      <div className="absolute inset-y-0 right-0 w-[260%] lg:w-full">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
          <polygon points={`${points.join(" ")} 100,100 0,100`} className="fill-chart-fill" />
          <polyline points={points.slice(0, LOW + 1).join(" ")} fill="none" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-ink" />
          <polyline points={points.slice(LOW).join(" ")} fill="none" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-accent" />
        </svg>
        <span
          className="absolute h-5 w-5 -translate-1/2 rounded-full border-3 border-white bg-accent"
          style={{ left: `${x(EMAIL_DAY)}%`, top: `${y(PRICES[EMAIL_DAY])}%` }}
        />
        {/* Sits just under the lowest point, so it never touches the line. */}
        <span
          className="absolute mt-1.5 -translate-x-1/2 font-semibold whitespace-nowrap text-accent lg:text-lg"
          style={{ left: `${x(EMAIL_DAY)}%`, top: `${y(0)}%` }}
        >
          This is when we email you
        </span>
      </div>
    </div>
  );
}
