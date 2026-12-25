/** A stock's symbol, set apart so it's the first thing you see. */
export default function TickerTag({ ticker, large = false }: { ticker: string; large?: boolean }) {
  return (
    <span className={`inline-block font-bold whitespace-nowrap ${large ? "rounded-md bg-button px-4 py-1.5 text-3xl text-white" : "sm:text-lg"}`}>
      {ticker}
    </span>
  );
}
