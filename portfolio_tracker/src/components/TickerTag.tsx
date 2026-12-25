const COLOURS = ["bg-[#c9f2dc]", "bg-[#ffe79a]", "bg-[#ffd8c4]", "bg-[#cbe0ff]", "bg-[#e3d9ff]", "bg-[#ffd3e2]"];

/** A stock's symbol on a coloured tag. The colour only depends on the symbol, so it's the same everywhere. */
export default function TickerTag({ ticker, large = false }: { ticker: string; large?: boolean }) {
  const sum = [...ticker].reduce((total, letter) => total * 31 + letter.charCodeAt(0), 7) >>> 0;
  return (
    <span
      className={`inline-block text-center font-display font-bold tracking-wide whitespace-nowrap text-ink ${COLOURS[sum % COLOURS.length]} ${
        large ? "rounded-2xl px-5 py-2 text-4xl" : "min-w-16 rounded-xl px-2 py-1.5 sm:min-w-20 sm:px-3 sm:text-lg"
      }`}
    >
      {ticker}
    </span>
  );
}
