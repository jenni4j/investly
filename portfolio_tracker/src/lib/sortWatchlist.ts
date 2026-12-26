import type { WatchlistEntry } from "../hooks/useWatchlist";

export type SortKey = "ticker" | "price" | "change";
export interface Sort { key: SortKey; descending: boolean }

export const SORT_LABELS: Record<SortKey, string> = { ticker: "Stock", price: "Price", change: "Since added" };

const SORT_VALUES: Record<SortKey, (e: WatchlistEntry) => string | number | null> = {
  ticker: (e) => e.ticker,
  price: (e) => e.quote?.lastPrice ?? null,
  change: (e) => e.changePct,
};

export function sortEntries(entries: WatchlistEntry[], { key, descending }: Sort) {
  const valueOf = SORT_VALUES[key];
  return [...entries].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null); // unknown values go last
    const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return descending ? -order : order;
  });
}
