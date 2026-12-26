import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, StickyNote, Trash2 } from "lucide-react";
import type { AlertsApi } from "../hooks/useAlerts";
import { useCompanyInfo, usePriceHistory } from "../hooks/useStockInfo";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatDate, formatPrice, percentChange } from "../lib/utils";
import AlertForm from "./AlertForm";
import AlertList from "./AlertList";
import CompanyInfo from "./CompanyInfo";
import NoteEditor from "./NoteEditor";
import PriceChange from "./PriceChange";
import PriceChart from "./PriceChart";

interface StockDetailProps {
  entry: WatchlistEntry;
  alerts: AlertsApi;
  onRemove: () => Promise<void>;
  onSaveNote: (text: string) => Promise<void>;
}

/** Everything about one stock on the watchlist. */
export default function StockDetail({ entry, alerts, onRemove, onSaveNote }: StockDetailProps) {
  const [panel, setPanel] = useState<"alerts" | "note" | null>(null);
  const [addingAlert, setAddingAlert] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const { history, loading } = usePriceHistory(entry.ticker, "1m");
  const { metrics, news, newsLoading } = useCompanyInfo(entry.ticker);

  const { quote } = entry;
  const name = entry.name || entry.ticker;
  const monthChange = percentChange(history[0]?.close, quote?.lastPrice ?? history.at(-1)?.close);

  const stockAlerts = alerts.alerts.filter((alert) => alert.watchlistId === entry.id);
  const watching = stockAlerts.filter((alert) => alert.status === "active");
  const alertCount = stockAlerts.length === 1 ? "1 alert" : `${stockAlerts.length} alerts`;

  const toggle = (next: "alerts" | "note") => {
    setPanel(panel === next ? null : next);
    setAddingAlert(false);
  };

  const closeAlertForm = () => {
    setAddingAlert(false);
    if (!stockAlerts.length) setPanel(null);
  };

  const remove = async () => {
    const alsoDeletes = stockAlerts.length
      ? ` This also deletes its ${stockAlerts.length === 1 ? "email alert" : `${stockAlerts.length} email alerts`}.`
      : "";
    if (!confirm(`Remove ${name} from your watchlist?${alsoDeletes}`)) return;
    setRemoving(true);
    setError("");
    try {
      await onRemove();
    } catch (err) {
      console.error(err);
      setError("We couldn't remove this stock. Please try again.");
      setRemoving(false);
    }
  };

  return (
    <article aria-label={name}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div>
          <h2 className="text-lg text-muted"><span className="mr-2 text-xl font-bold text-ink">{entry.ticker}</span> {name !== entry.ticker && name}</h2>
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums lg:text-5xl">{formatPrice(quote?.lastPrice, quote?.currency)}</p>
          <p className="mt-1.5 text-lg">{loading ? "\u00a0" : <PriceChange percent={monthChange} suffix="in the past 30 days" />}</p>
        </div>

        <div className="flex items-center">
          <button
            className={stockAlerts.length ? "btn mr-1 bg-accent-soft text-accent hover:bg-hover" : "btn-primary mr-1"}
            onClick={() => toggle("alerts")}
            disabled={alerts.status !== "ready"}
            aria-expanded={panel === "alerts"}
            aria-label={stockAlerts.length ? `${alertCount} for ${name}` : `Email me when… for ${name}`}
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {stockAlerts.length ? alertCount : "Email me when…"}
          </button>
          <div className="group/note relative">
            <button
              className="btn-icon"
              onClick={() => toggle("note")}
              aria-expanded={panel === "note"}
              aria-label={`${entry.notes ? "Edit" : "Add"} note for ${name}`}
              aria-description={entry.notes ?? undefined}
              title={entry.notes ? undefined : "Add note"}
            >
              <StickyNote className={`h-5 w-5 ${entry.notes ? "fill-accent/35 text-accent" : ""}`} aria-hidden="true" />
            </button>
            {entry.notes && panel !== "note" && (
              <div aria-hidden="true" className="pointer-events-none absolute top-full right-0 z-30 mt-1 hidden w-max max-w-64 rounded-lg bg-ink px-4 py-3 text-left break-words whitespace-pre-wrap text-white shadow-xl group-focus-within/note:block group-hover/note:block">
                {entry.notes}
              </div>
            )}
          </div>
          <button className="btn-icon hover:text-down" onClick={() => void remove()} disabled={removing} aria-label={`Remove ${name}`} title="Remove">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {error && <p role="alert" className="mt-4 text-down">{error}</p>}

      {panel === "alerts" && (
        <div className="mt-5 space-y-5 rounded-lg bg-wash p-5">
          <AlertList alerts={stockAlerts} stockName={name} onReactivate={alerts.reactivate} onDelete={alerts.remove} />
          {addingAlert || !stockAlerts.length ? (
            <AlertForm
              watchlistId={entry.id}
              stockName={name}
              email={alerts.email}
              onCreate={async (text, rule) => {
                await alerts.create(entry.id, text, rule);
                setAddingAlert(false);
              }}
              onClose={closeAlertForm}
            />
          ) : (
            <button className="btn-primary" onClick={() => setAddingAlert(true)}>Add another alert</button>
          )}
        </div>
      )}
      {panel === "note" && (
        <div className="mt-5 rounded-lg bg-wash p-5">
          <NoteEditor id={`note-${entry.id}`} initial={entry.notes ?? ""} onSave={onSaveNote} onClose={() => setPanel(null)} />
        </div>
      )}

      <section aria-label="Price over the past 30 days" className="mt-5">
        <PriceChart data={history} loading={loading} currency={quote?.currency} height={210} simple />
      </section>

      <dl className="mt-6 grid gap-x-10 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
        <div>
          <dt className="text-muted">Since you added it</dt>
          <dd className="mt-0.5">
            <PriceChange percent={entry.changePct} />
            {/* Without live data we do not know the currency, so leave the price out rather than guess. */}
            {quote?.lastPrice && entry.price_at_entry > 0 && <> from {formatPrice(entry.price_at_entry, quote.currency)}</>} on {formatDate(entry.date_added)}
          </dd>
        </div>
        {watching.length > 0 && (
          <div>
            <dt className="text-muted">We'll email you when it</dt>
            {watching.map((alert) => <dd key={alert.id} className="mt-0.5">{alert.summary}</dd>)}
          </div>
        )}
      </dl>

      <CompanyInfo description={metrics?.description} news={news} newsLoading={newsLoading} />

      <p className="mt-8">
        <Link to={`/charts/${encodeURIComponent(entry.ticker)}`} state={{ name }} className="link">See longer price charts</Link>
      </p>
    </article>
  );
}
