import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, StickyNote, Trash2 } from "lucide-react";
import type { AlertsApi } from "../hooks/useAlerts";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatDate, formatPrice } from "../lib/utils";
import AlertForm from "./AlertForm";
import AlertList from "./AlertList";
import PriceChange from "./PriceChange";

interface StockCardProps {
  entry: WatchlistEntry;
  alerts: AlertsApi;
  onRemove: () => Promise<void>;
  onSaveNote: (text: string) => Promise<void>;
}

export default function StockCard({ entry, alerts, onRemove, onSaveNote }: StockCardProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [addingAlert, setAddingAlert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const name = entry.name || entry.ticker;
  const { quote } = entry;
  const stockAlerts = alerts.alerts.filter((alert) => alert.watchlistId === entry.id);
  const today = quote?.regularMarketChangePercent ?? null;

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const alsoDeletes = stockAlerts.length
      ? ` This also deletes its ${stockAlerts.length === 1 ? "email alert" : `${stockAlerts.length} email alerts`}.`
      : "";
    if (!confirm(`Remove ${name} from your watchlist?${alsoDeletes}`)) return;
    void run(onRemove, "We couldn't remove this stock. Please try again.");
  };

  const saveNote = () =>
    run(async () => {
      await onSaveNote(draft ?? "");
      setDraft(null);
    }, "We couldn't save your note. Please try again.");

  return (
    <li className="card p-5" aria-label={name}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link
            to={`/charts/${encodeURIComponent(entry.ticker)}`}
            state={{ name }}
            className="text-xl font-bold text-blue-800 underline decoration-blue-300 underline-offset-4 hover:decoration-blue-800"
          >
            {name}
          </Link>
          <p className="text-gray-600">{entry.ticker}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-bold tabular-nums">
            {quote?.lastPrice ? formatPrice(quote.lastPrice, quote.currency) : <span className="text-lg text-gray-600">Price not available</span>}
          </p>
          <p><PriceChange percent={today === null ? null : today * 100} suffix="today" /></p>
        </div>
      </div>

      <p className="mt-3">
        <PriceChange percent={entry.changePct} suffix={`since you added it on ${formatDate(entry.date_added)}`} />
        {quote && entry.price_at_entry > 0 && (
          <span className="text-gray-600"> (it was {formatPrice(entry.price_at_entry, quote.currency)})</span>
        )}
      </p>

      {entry.notes && draft === null && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-50 px-4 py-2"><span className="font-semibold">Your note:</span> {entry.notes}</p>
      )}

      <AlertList alerts={stockAlerts} stockName={name} onReactivate={alerts.reactivate} onDelete={alerts.remove} />

      {addingAlert && (
        <AlertForm
          watchlistId={entry.id}
          stockName={name}
          email={alerts.email}
          onCreate={(text, rule) => alerts.create(entry.id, text, rule)}
          onClose={() => setAddingAlert(false)}
        />
      )}

      {draft !== null && (
        <div className="mt-3">
          <label className="mb-1 block font-semibold" htmlFor={`note-${entry.id}`}>Your note</label>
          <textarea
            id={`note-${entry.id}`}
            autoFocus
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }}
            className="field"
          />
          <div className="mt-2 flex gap-3">
            <button className="btn-primary" onClick={() => void saveNote()} disabled={busy}>Save note</button>
            <button className="btn" onClick={() => setDraft(null)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-3 font-medium text-red-700">{error}</p>}

      {draft === null && !addingAlert && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => setAddingAlert(true)} disabled={busy || alerts.status !== "ready"}>
            <Bell className="h-5 w-5" aria-hidden="true" />
            Email me when…
          </button>
          <button className="btn" onClick={() => setDraft(entry.notes ?? "")} disabled={busy}>
            <StickyNote className="h-5 w-5" aria-hidden="true" />
            {entry.notes ? "Edit note" : "Add note"}
          </button>
          <button className="btn" onClick={remove} disabled={busy}>
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            Remove
          </button>
        </div>
      )}
    </li>
  );
}
