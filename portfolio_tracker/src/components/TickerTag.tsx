/** A stock's symbol, set apart so it's the first thing you see. */
export default function TickerTag({ ticker, large = false }: { ticker: string; large?: boolean }) {
  return (
    <span
      className={`inline-block bg-accent-soft text-center font-bold whitespace-nowrap sm:tracking-wide text-accent ${
        large ? "rounded-lg px-4 py-1.5 text-3xl" : "min-w-16 rounded-md px-1.5 py-1 sm:min-w-20 sm:px-3"
      }`}
    >
      {ticker}
    </span>
  );
}
