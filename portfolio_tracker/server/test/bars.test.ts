import { expect, it } from "vitest";
import { toPriceHistory } from "../src/alerts/bars.js";

const chart = (last: number | null, overrides = {}) => ({
  meta: {
    currency: "USD",
    exchangeTimezoneName: "America/New_York",
    regularMarketPrice: 345.67,
    regularMarketTime: new Date("2026-12-24T18:00:01Z"),
    currentTradingPeriod: { regular: { start: new Date("2026-12-24T14:30:00Z"), end: new Date("2026-12-24T18:00:00Z") } },
    ...overrides,
  },
  quotes: [
    { date: new Date("2026-12-22T14:30:00Z"), close: null },
    { date: new Date("2026-12-23T14:30:00Z"), close: 342.42999267578125 },
    { date: new Date("2026-12-24T14:30:00Z"), close: last },
  ],
});
const during = new Date("2026-12-24T16:00:00Z");
const after = new Date("2026-12-24T22:10:00Z");

it("leaves out today's price while the market is open", () => {
  expect(toPriceHistory(chart(344), during).bars).toEqual([{ date: "2026-12-23", close: 342.43 }]);
});
it("uses the final price when Yahoo hasn't filled in the close yet", () => {
  expect(toPriceHistory(chart(null), after).bars.at(-1)).toEqual({ date: "2026-12-24", close: 345.67 });
});
it("doesn't pass off an older price as today's close", () => {
  const stale = chart(null, { regularMarketTime: new Date("2026-12-23T21:00:00Z") });
  expect(toPriceHistory(stale, after).bars.at(-1)!.date).toBe("2026-12-23");
});
it("skips days without a price", () => {
  expect(toPriceHistory(chart(345), after).bars.map((b) => b.date)).toEqual(["2026-12-23", "2026-12-24"]);
});
it("converts pence to pounds", () => {
  const { currency, divisor, bars } = toPriceHistory(chart(3836, { currency: "GBp" }), after);
  expect([currency, divisor, bars.at(-1)!.close]).toEqual(["GBP", 100, 38.36]);
});
