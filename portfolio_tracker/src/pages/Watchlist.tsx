import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import StockSearch from "../components/StockSearch";
import StockRow from "../components/StockRow";
import { useAlerts } from "../hooks/useAlerts";
import { useWatchlist, type WatchlistEntry } from "../hooks/useWatchlist";
import { formatDateTime } from "../lib/utils";

type SortKey = "ticker" | "name" | "price" | "today" | "added" | "change";
interface Sort { key: SortKey; descending: boolean }

const SORT_VALUES: Record<SortKey, (e: WatchlistEntry) => string | number | null> = {
  ticker: (e) => e.ticker,
  name: (e) => (e.name || e.ticker).toLowerCase(),
  price: (e) => e.quote?.lastPrice ?? null,
  today: (e) => e.quote?.regularMarketChangePercent ?? null,
  added: (e) => e.date_added,
  change: (e) => e.changePct,
};

function sortEntries(entries: WatchlistEntry[], { key, descending }: Sort) {
  const valueOf = SORT_VALUES[key];
  return [...entries].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null); // unknown values go last
    const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return descending ? -order : order;
  });
}

interface SortHeaderProps { label: string; column: SortKey; sort: Sort; onSort: (key: SortKey) => void; className?: string; left?: boolean }

function SortHeader({ label, column, sort, onSort, className = "", left = false }: SortHeaderProps) {
  const active = sort.key === column;
  const Icon = active && !sort.descending ? ChevronUp : ChevronDown;
  return (
    <th scope="col" aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"} className={`py-1.5 font-medium ${left ? "text-left" : "text-right"} ${className}`}>
      <button onClick={() => onSort(column)} className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap hover:text-ink ${active ? "text-ink" : ""}`}>
        {label}
        <Icon className={`h-4 w-4 ${active ? "" : "opacity-40"}`} aria-hidden="true" />
      </button>
    </th>
  );
}

export default function Watchlist() {
  const { entries, status, pricesFailed, retry, add, remove, saveNote } = useWatchlist();
  const alerts = useAlerts();
  const [sort, setSort] = useState<Sort>({ key: "change", descending: true });
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // Symbols and names start A to Z; numbers and dates start with the biggest or newest.
  const changeSort = (key: SortKey) =>
    setSort((prev) => ({ key, descending: prev.key === key ? !prev.descending : key !== "name" && key !== "ticker" }));

  const addStock = async (stock: { symbol: string; name: string }) => {
    setMessage({ text: `Adding ${stock.name}…`, ok: true });
    try {
      const result = await add(stock);
      if (result === "added") setMessage({ text: `${stock.name} was added to your watchlist.`, ok: true });
      else if (result === "duplicate") setMessage({ text: `${stock.name} is already on your watchlist.`, ok: true });
      else setMessage({ text: `We couldn't find a price for ${stock.name}, so it wasn't added.`, ok: false });
    } catch (err) {
      console.error(err);
      setMessage({ text: `We couldn't add ${stock.name}. Please try again.`, ok: false });
    }
  };

  const header = { sort, onSort: changeSort };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-10 pb-32 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Watchlist</h1>
        {status === "ready" && (
          <div className="w-full sm:w-96"><StockSearch onSelect={(stock) => void addStock(stock)} /></div>
        )}
      </div>

      <p role="status" className={message ? `mb-4 ${message.ok ? "" : "text-down"}` : ""}>{message?.text}</p>

      {status === "loading" && <p className="py-16 text-center text-muted">Loading your watchlist…</p>}

      {status === "error" && (
        <div role="alert" className="card px-6 py-12 text-center">
          <p className="mb-4">We couldn't load your watchlist. Please check your internet connection.</p>
          <button onClick={retry} className="btn-primary">Try again</button>
        </div>
      )}

      {status === "ready" && pricesFailed && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-300 bg-amber-50 px-6 py-4">
          <p>We can't get the latest prices right now. Your stocks are safe.</p>
          <button onClick={retry} className="btn-primary">Try again</button>
        </div>
      )}

      {status === "ready" && entries.length > 0 && alerts.status === "error" && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-300 bg-amber-50 px-6 py-4">
          <p>We can't show your email alerts right now.</p>
          <button onClick={alerts.retry} className="btn-primary">Try again</button>
        </div>
      )}

      {status === "ready" && entries.length === 0 && (
        <div className="card px-6 py-16 text-center">
          <p className="text-xl font-semibold">Your watchlist is empty</p>
          <p className="mt-1 text-muted">Search for a company above to add your first stock.</p>
        </div>
      )}

      {status === "ready" && entries.length > 0 && (
        <div className="card pb-1.5 [&_th:first-child]:rounded-tl-lg [&_th:last-child]:rounded-tr-lg">
        <table className="w-full">
          <thead className="bg-head text-muted">
            <tr>
              <SortHeader {...header} label="Ticker" column="ticker" left className="pl-2 sm:pl-5" />
              <SortHeader {...header} label="Company" column="name" left className="pl-2 sm:pl-3" />
              <th scope="col" className="hidden px-3 py-1.5 text-left font-medium whitespace-nowrap xl:table-cell">Last 30 days</th>
              <SortHeader {...header} label="Price" column="price" className="pr-2 sm:pr-3" />
              <SortHeader {...header} label="Today" column="today" className="hidden px-3 lg:table-cell" />
              <SortHeader {...header} label="Added at" column="added" className="hidden px-3 xl:table-cell" />
              <SortHeader {...header} label="Since added" column="change" className="hidden px-3 lg:table-cell" />
              <th scope="col" className="hidden lg:table-cell"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          {sortEntries(entries, sort).map((entry) => (
            <StockRow
              key={entry.id}
              entry={entry}
              alerts={alerts}
              onRemove={() => remove(entry.id)}
              onSaveNote={(text) => saveNote(entry.id, text)}
            />
          ))}
        </table>
        </div>
      )}

      {status === "ready" && alerts.alerts.length > 0 && (
        <p className="mt-6 px-2 text-muted">
          Alerts go to <strong className="font-semibold text-ink">{alerts.email}</strong>. We check prices each weekday after the market closes.
          {alerts.lastCheckedAt && <> Last checked {formatDateTime(alerts.lastCheckedAt)}.</>}
        </p>
      )}
    </main>
  );
}
