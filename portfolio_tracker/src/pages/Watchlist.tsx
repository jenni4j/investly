import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import StockDetail from "../components/StockDetail";
import StockList from "../components/StockList";
import StockSearch from "../components/StockSearch";
import { useAlerts } from "../hooks/useAlerts";
import { useIsWide } from "../hooks/useIsWide";
import { useWatchlist } from "../hooks/useWatchlist";
import { sortEntries, type Sort, type SortKey } from "../lib/sortWatchlist";
import { formatDateTime } from "../lib/utils";

export default function Watchlist() {
  const { entries, status, pricesFailed, retry, add, remove, saveNote } = useWatchlist();
  const alerts = useAlerts();
  const [sort, setSort] = useState<Sort>({ key: "change", descending: true });
  const [params, setParams] = useSearchParams();
  const [defaultId, setDefaultId] = useState<number | null>(null);
  const wide = useIsWide();
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const sorted = sortEntries(entries, sort);
  // The open stock is in the address, so refreshing and the Back button work. Newly added stocks are opened by ticker.
  const open = params.get("stock");
  const chosen = entries.find((e) => String(e.id) === open) ?? entries.find((e) => e.ticker === open);
  // With room for both, a stock is always shown. It stays put when the list is sorted.
  if (sorted.length && !entries.some((e) => e.id === defaultId)) setDefaultId(sorted[0].id);
  const shown = chosen ?? (wide ? entries.find((e) => e.id === defaultId) : undefined);
  const showList = wide || !chosen;

  const show = (stock: string) => {
    setParams({ stock }, { replace: Boolean(chosen) });
    window.scrollTo(0, 0);
  };

  // Symbols start A to Z; numbers start with the biggest.
  const changeSort = (key: SortKey) =>
    setSort((prev) => ({ key, descending: prev.key === key ? !prev.descending : key !== "ticker" }));

  const addStock = async (stock: { symbol: string; name: string }) => {
    setMessage({ text: `Adding ${stock.name}…`, ok: true });
    try {
      const result = await add(stock);
      if (result === "added") setMessage({ text: `${stock.name} was added to your watchlist.`, ok: true });
      else if (result === "duplicate") setMessage({ text: `${stock.name} is already on your watchlist.`, ok: true });
      else setMessage({ text: `We couldn't find a price for ${stock.name}, so it wasn't added.`, ok: false });
      if (result !== "no-price") show(stock.symbol);
    } catch (err) {
      console.error(err);
      setMessage({ text: `We couldn't add ${stock.name}. Please try again.`, ok: false });
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6">
      <h1 className="sr-only">Watchlist</h1>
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

      {status === "ready" && (
        <div className="lg:grid lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-14">
          {showList && (
            <div className="lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100dvh-3rem)] lg:flex-col lg:self-start">
              <div className="mb-3"><StockSearch onSelect={(stock) => void addStock(stock)} /></div>
              {entries.length > 0 && (
                <div className="lg:min-h-0 lg:overflow-y-auto">
                  <StockList
                    entries={sorted}
                    sort={sort}
                    onSort={changeSort}
                    selectedId={shown?.id}
                    onSelect={(entry) => { setMessage(null); show(String(entry.id)); }}
                    watchedIds={new Set(alerts.alerts.filter((a) => a.status === "active").map((a) => a.watchlistId))}
                  />
                </div>
              )}
            </div>
          )}

          {shown && (
            <div>
              {!wide && (
                <button className="mb-3 inline-flex min-h-11 items-center font-medium text-muted hover:text-ink" onClick={() => { setMessage(null); setParams({}); }}>← All my stocks</button>
              )}
              <StockDetail
                key={shown.id}
                entry={shown}
                alerts={alerts}
                onRemove={() => remove(shown.id)}
                onSaveNote={(text) => saveNote(shown.id, text)}
              />
            </div>
          )}

          {entries.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-xl font-semibold">Your watchlist is empty</p>
              <p className="mt-1 text-muted">Search for a company to add your first stock.</p>
            </div>
          )}
        </div>
      )}

      {status === "ready" && alerts.alerts.length > 0 && (
        <p className="mt-10 border-t border-line pt-5 text-muted">
          Alerts go to <strong className="font-semibold text-ink">{alerts.email}</strong>. We check prices each weekday after the market closes.
          {alerts.lastCheckedAt && <> Last checked {formatDateTime(alerts.lastCheckedAt)}.</>}
        </p>
      )}
    </main>
  );
}
