import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, StickyNote, Trash2 } from "lucide-react";
import type { AlertsApi } from "../hooks/useAlerts";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatDate, formatPrice } from "../lib/utils";
import AlertForm from "./AlertForm";
import AlertList from "./AlertList";
import NoteEditor from "./NoteEditor";
import PriceChange from "./PriceChange";
import Sparkline from "./Sparkline";

interface StockRowProps {
  entry: WatchlistEntry;
  alerts: AlertsApi;
  onRemove: () => Promise<void>;
  onSaveNote: (text: string) => Promise<void>;
}

/** One stock: a table row, a second line of details on small screens, and an optional panel underneath. */
export default function StockRow({ entry, alerts, onRemove, onSaveNote }: StockRowProps) {
  const [panel, setPanel] = useState<"alerts" | "note" | null>(null);
  const [addingAlert, setAddingAlert] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  const { quote } = entry;
  const name = entry.name || entry.ticker;
  const today = quote?.regularMarketChangePercent ?? null;
  const todayPercent = today === null ? null : today * 100;
  const entryPrice = entry.price_at_entry > 0 ? formatPrice(entry.price_at_entry, quote?.currency) : "—";

  const stockAlerts = alerts.alerts.filter((alert) => alert.watchlistId === entry.id);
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

  const actions = (
    <div className="flex items-center lg:justify-end">
      <button
        className="btn px-4"
        onClick={() => toggle("alerts")}
        disabled={alerts.status !== "ready"}
        aria-expanded={panel === "alerts"}
        aria-label={stockAlerts.length ? `${alertCount} for ${name}` : `Email me when… for ${name}`}
      >
        <Bell className={`h-5 w-5 ${stockAlerts.length ? "fill-amber-200" : ""}`} aria-hidden="true" />
        {stockAlerts.length ? alertCount : "Email me when…"}
      </button>
      <button
        className="btn-icon"
        onClick={() => toggle("note")}
        aria-expanded={panel === "note"}
        aria-label={`${entry.notes ? "Edit" : "Add"} note for ${name}`}
        title={entry.notes ? "Edit note" : "Add note"}
      >
        <StickyNote className={`h-5 w-5 ${entry.notes ? "fill-amber-200 text-ink" : ""}`} aria-hidden="true" />
      </button>
      <button className="btn-icon hover:text-down" onClick={() => void remove()} disabled={removing} aria-label={`Remove ${name}`} title="Remove">
        <Trash2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <tbody aria-label={name} className="group border-b border-line">
      <tr className="transition-colors lg:group-hover:bg-wash/60">
        <td className="py-4 pr-4 lg:pl-3">
          <div className="flex items-center gap-4">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wash font-semibold text-muted">
              {name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <Link to={`/charts/${encodeURIComponent(entry.ticker)}`} state={{ name }} className="font-semibold hover:underline hover:underline-offset-4">
                {name}
              </Link>
              <p className="text-muted">{entry.ticker}</p>
              {entry.notes && panel !== "note" && <p className="line-clamp-2 max-w-xs text-muted italic">{entry.notes}</p>}
            </div>
          </div>
        </td>
        <td className="hidden px-3 xl:table-cell"><Sparkline values={quote?.recentCloses ?? []} /></td>
        <td className="py-4 text-right tabular-nums lg:px-3">
          <span className="font-semibold">{formatPrice(quote?.lastPrice, quote?.currency)}</span>
          <div className="lg:hidden"><PriceChange percent={todayPercent} /></div>
        </td>
        <td className="hidden px-3 text-right lg:table-cell"><PriceChange percent={todayPercent} /></td>
        <td className="hidden px-3 text-right tabular-nums lg:table-cell">
          {entryPrice}
          <p className="whitespace-nowrap text-muted">{formatDate(entry.date_added)}</p>
        </td>
        <td className="hidden px-3 text-right lg:table-cell"><PriceChange percent={entry.changePct} /></td>
        <td className="hidden lg:table-cell">{actions}</td>
      </tr>

      <tr className="lg:hidden">
        <td colSpan={2} className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="text-muted"><PriceChange percent={entry.changePct} /> since {formatDate(entry.date_added)}</span>
            {actions}
          </div>
        </td>
      </tr>

      {(panel || error) && (
        <tr>
          <td colSpan={7} className="pb-5">
            {error && <p role="alert" className="mb-2 text-down lg:pl-3">{error}</p>}
            {panel === "alerts" && (
              <div className="space-y-5 rounded-2xl bg-wash p-5">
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
              <div className="rounded-2xl bg-wash p-5">
                <NoteEditor id={`note-${entry.id}`} initial={entry.notes ?? ""} onSave={onSaveNote} onClose={() => setPanel(null)} />
              </div>
            )}
          </td>
        </tr>
      )}
    </tbody>
  );
}
