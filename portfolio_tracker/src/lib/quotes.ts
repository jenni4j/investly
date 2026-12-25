import { BASE_URL } from "./api";
import type { Momentum } from "../types/Momentum";

export interface Quote {
  ticker: string;
  name: string;
  industry: string;
  /** null when the price could not be fetched. Never 0. */
  lastPrice: number | null;
  /** Today's change as a fraction: 0.01 is +1%. */
  regularMarketChangePercent: number | null;
  currency: string;
  momentum: Momentum | null;
  /** Daily closes for about the past month, oldest first. */
  recentCloses: number[];
}

export async function fetchQuotes(tickers: string[]): Promise<Quote[]> {
  const unique = [...new Set(tickers)];
  if (!unique.length) return [];

  const res = await fetch(`${BASE_URL}/api/quotes?tickers=${encodeURIComponent(unique.join(","))}`);
  if (!res.ok) throw new Error(`Quotes request failed (${res.status})`);
  const quotes = (await res.json()) as (Partial<Quote> & { ticker: string; description?: string })[];

  return quotes.map((q) => {
    const lastPrice = q.lastPrice && q.lastPrice > 0 ? q.lastPrice : null;
    return {
      ticker: q.ticker,
      name: q.name ?? q.ticker,
      industry: q.industry || q.description || "Unknown",
      lastPrice,
      regularMarketChangePercent: lastPrice === null ? null : q.regularMarketChangePercent ?? null,
      currency: q.currency ?? "USD",
      momentum: q.momentum ?? null,
      recentCloses: q.recentCloses ?? [],
    };
  });
}
