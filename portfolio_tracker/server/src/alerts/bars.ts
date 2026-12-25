import YahooFinance from "yahoo-finance2";
import { validPrice } from "../prices.js";
import type { Bar } from "./evaluate.js";

const yf = new YahooFinance();

// Yahoo quotes some exchanges in 1/100ths of the currency (e.g. London in pence).
const MINOR_UNITS: Record<string, string> = { GBp: "GBP", ZAc: "ZAR", ILA: "ILS" };

export interface PriceHistory {
  /** Main currency unit; all closes are converted to it. */
  currency: string;
  /** Divide a raw Yahoo price by this to get the main unit. */
  divisor: number;
  /** Completed trading days only, oldest first. */
  bars: Bar[];
}

interface ChartData {
  meta: {
    currency?: string | null;
    exchangeTimezoneName: string;
    regularMarketPrice?: number | null;
    regularMarketTime?: Date | null;
    currentTradingPeriod: { regular: { start: Date; end: Date } };
  };
  quotes: { date: Date; close?: number | null }[];
}

export function toPriceHistory({ meta, quotes }: ChartData, now: Date): PriceHistory {
  const dateOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: meta.exchangeTimezoneName });
  const minorOf = meta.currency ? MINOR_UNITS[meta.currency] : undefined;
  const divisor = minorOf ? 100 : 1;
  const session = meta.currentTradingPeriod.regular;
  const sessionDate = dateOf(session.start);

  const closes = new Map<string, number>();
  for (const quote of quotes) {
    const date = dateOf(quote.date);
    let close = quote.close;
    if (date >= sessionDate) {
      if (now < session.end) continue; // still trading: not a closing price yet
      // For hours after the close Yahoo leaves the day's close empty; the final price is in meta.
      if (close == null && meta.regularMarketTime && dateOf(meta.regularMarketTime) === date) {
        close = meta.regularMarketPrice;
      }
    }
    const valid = validPrice(close);
    // Yahoo's closes carry float noise (342.42999…), which would make an unchanged price look like a move.
    if (valid !== null) closes.set(date, Math.round((valid / divisor) * 10_000) / 10_000);
  }

  return {
    currency: minorOf ?? meta.currency ?? "USD",
    divisor,
    bars: [...closes].map(([date, close]) => ({ date, close })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/** Enough history for the longest rule (252 trading days). Throws if no completed prices come back. */
export async function fetchPriceHistory(ticker: string): Promise<PriceHistory> {
  const now = new Date();
  const period1 = new Date(now.getTime() - 400 * 24 * 3600 * 1000);
  const chart = await yf.chart(ticker, { interval: "1d", period1, period2: now });
  const history = toPriceHistory(chart, now);
  if (!history.bars.length) throw new Error(`No completed prices for ${ticker}`);
  return history;
}
