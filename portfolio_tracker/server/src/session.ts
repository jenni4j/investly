interface PricePoint { date: Date; close: number | null }

/** The most recent trading day's prices, with times as shown on the exchange's own clock. */
export function lastSession(quotes: PricePoint[], timeZone = "America/New_York") {
  const last = quotes.at(-1);
  if (!last) return [];
  const dayOf = (date: Date) => date.toLocaleDateString("en-CA", { timeZone });
  const day = dayOf(last.date);
  return quotes
    .filter((quote) => dayOf(quote.date) === day)
    .map(({ date, close }) => ({ time: date.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" }), close }));
}
