import { useState } from "react";
import StockSearch from "../components/StockSearch";
import StockCard from "../components/StockCard";
import { useAlerts } from "../hooks/useAlerts";
import { useWatchlist, type WatchlistEntry } from "../hooks/useWatchlist";
import { formatDateTime } from "../lib/utils";

type Sort = "newest" | "name" | "gain" | "drop";

const byChange = (a: WatchlistEntry, b: WatchlistEntry, direction: 1 | -1) => {
  if (a.changePct === null || b.changePct === null) return Number(a.changePct === null) - Number(b.changePct === null);
  return direction * (a.changePct - b.changePct);
};

const SORTS: Record<Sort, { label: string; compare: (a: WatchlistEntry, b: WatchlistEntry) => number }> = {
  newest: { label: "Newest first", compare: (a, b) => b.date_added.localeCompare(a.date_added) || b.id - a.id },
  name: { label: "Name (A to Z)", compare: (a, b) => (a.name || a.ticker).localeCompare(b.name || b.ticker) },
  gain: { label: "Biggest rise", compare: (a, b) => byChange(a, b, -1) },
  drop: { label: "Biggest fall", compare: (a, b) => byChange(a, b, 1) },
};

export default function Watchlist() {
  const { entries, status, pricesFailed, retry, add, remove, saveNote } = useWatchlist();
  const alerts = useAlerts();
  const [sort, setSort] = useState<Sort>("newest");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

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

  return (
    <main className="mx-auto max-w-4xl px-4 pt-8 pb-32">
      <h1 className="mb-6 text-3xl font-bold">My Watchlist</h1>

      {status === "loading" && <p>Loading your watchlist…</p>}

      {status === "error" && (
        <div role="alert" className="card p-5">
          <p className="mb-3 text-lg">We couldn't load your watchlist. Please check your internet connection.</p>
          <button onClick={retry} className="btn-primary">Try again</button>
        </div>
      )}

      {status === "ready" && (
        <>
          <section className="card mb-6 p-5">
            <h2 className="mb-2 text-lg font-bold">Add a stock</h2>
            <StockSearch onSelect={(stock) => void addStock(stock)} />
            <p role="status" className={message ? `mt-3 font-medium ${message.ok ? "text-gray-800" : "text-red-700"}` : ""}>
              {message?.text}
            </p>
          </section>

          {pricesFailed && (
            <div role="alert" className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-amber-400 bg-amber-50 p-5">
              <p>We can't get the latest prices right now. Your stocks are safe.</p>
              <button onClick={retry} className="btn">Try again</button>
            </div>
          )}

          {alerts.status === "error" && entries.length > 0 && (
            <div role="alert" className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-amber-400 bg-amber-50 p-5">
              <p>We can't show your email alerts right now.</p>
              <button onClick={alerts.retry} className="btn">Try again</button>
            </div>
          )}

          {alerts.alerts.length > 0 && (
            <p className="mb-4 text-gray-700">
              Alerts go to <strong>{alerts.email}</strong>. We check prices each weekday after the market closes.
              {alerts.lastCheckedAt && <> Last checked {formatDateTime(alerts.lastCheckedAt)}.</>}
            </p>
          )}

          {entries.length === 0 && (
            <p className="py-8 text-center text-lg">Your watchlist is empty. Search for a company above to add your first stock.</p>
          )}

          {entries.length > 1 && (
            <label className="mb-4 flex items-center justify-end gap-3">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="min-h-11 rounded-lg border border-gray-400 bg-white px-3">
                {Object.entries(SORTS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}

          <ul className="space-y-4">
            {[...entries].sort(SORTS[sort].compare).map((entry) => (
              <StockCard
                key={entry.id}
                entry={entry}
                alerts={alerts}
                onRemove={() => remove(entry.id)}
                onSaveNote={(text) => saveNote(entry.id, text)}
              />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
