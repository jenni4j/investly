import { Bell, ChevronDown, ChevronUp } from "lucide-react";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatPrice } from "../lib/utils";
import PriceChange from "./PriceChange";
import TickerTag from "./TickerTag";
import { SORT_LABELS, type Sort, type SortKey } from "../lib/sortWatchlist";

interface StockListProps {
  /** Already in the order to show them. */
  entries: WatchlistEntry[];
  sort: Sort;
  onSort: (key: SortKey) => void;
  selectedId?: number;
  onSelect: (entry: WatchlistEntry) => void;
  watchedIds: Set<number>;
}

export default function StockList({ entries, sort, onSort, selectedId, onSelect, watchedIds }: StockListProps) {
  return (
    <>
      <div role="group" aria-label="Sort your stocks" className="flex px-1 text-muted lg:px-3">
        {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => {
          const active = sort.key === key;
          const Icon = active && !sort.descending ? ChevronUp : ChevronDown;
          return (
            <button
              key={key}
              onClick={() => onSort(key)}
              aria-pressed={active}
              className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap hover:text-ink ${key === "ticker" ? "mr-auto" : "ml-4"} ${active ? "font-medium text-ink" : ""}`}
            >
              {SORT_LABELS[key]}
              {active && <span className="sr-only">, {sort.descending ? "highest first" : "lowest first"}</span>}
              <Icon className={`h-4 w-4 ${active ? "" : "opacity-40"}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <ul aria-label="Your stocks" className="divide-y divide-line lg:divide-y-0">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              onClick={() => onSelect(entry)}
              aria-current={entry.id === selectedId || undefined}
              className={`flex w-full items-center justify-between gap-4 px-1 py-3 text-left transition-colors lg:rounded-lg lg:px-3 ${entry.id === selectedId ? "bg-accent-soft" : "hover:bg-wash"}`}
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <TickerTag ticker={entry.ticker} />
                  {watchedIds.has(entry.id) && <><Bell className="h-4 w-4 text-accent" aria-hidden="true" /><span className="sr-only">has an email alert</span></>}
                </span>
                <span className="block text-muted">{entry.name || entry.ticker}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-medium sm:text-lg">{formatPrice(entry.quote?.lastPrice, entry.quote?.currency)}</span>
                <PriceChange percent={entry.changePct} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
