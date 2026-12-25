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
import TickerTag from "./TickerTag";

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
  // Without live data we do not know the currency, so show nothing rather than guess.
  const entryPrice = quote?.lastPrice && entry.price_at_entry > 0 ? formatPrice(entry.price_at_entry, quote.currency) : "—";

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
        className={stockAlerts.length ? "btn bg-butter px-4 hover:bg-[#ffcb2e]" : "btn border border-line bg-white px-4 hover:bg-butter"}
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
          <StickyNote className={`h-5 w-5 ${entry.notes ? "fill-butter text-ink" : ""}`} aria-hidden="true" />
        </button>
        {entry.notes && panel !== "note" && (
          <div aria-hidden="true" className="pointer-events-none absolute right-0 bottom-full z-30 mb-1 hidden w-max max-w-64 rounded-2xl rounded-br-sm bg-ink px-4 py-3 text-left break-words whitespace-pre-wrap text-white shadow-xl group-focus-within/note:block group-hover/note:block">
            {entry.notes}
          </div>
        )}
      </div>
      <button className="btn-icon hover:text-down" onClick={() => void remove()} disabled={removing} aria-label={`Remove ${name}`} title="Remove">
        <Trash2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );

  // Every other stock gets a tinted background, rounded at its outer corners.
  const shade = "transition-colors group-even:bg-wash group-hover:bg-[#fff6d6]";
  const chart = { to: `/charts/${encodeURIComponent(entry.ticker)}`, state: { name } };

  return (
    <tbody aria-label={name} className="group">
      <tr>
        <td className={`${shade} rounded-tl-2xl py-3 pl-2 sm:pl-3 lg:rounded-l-2xl`}>
          <Link {...chart} className="inline-block rounded-xl transition-transform hover:-translate-y-0.5"><TickerTag ticker={entry.ticker} /></Link>
        </td>
        <td className={`${shade} px-2 py-3 sm:px-3`}>
          <Link {...chart} className="font-semibold hover:underline hover:underline-offset-4">{name}</Link>
        </td>
        <td className={`${shade} hidden px-3 py-3 xl:table-cell`}><Sparkline values={quote?.recentCloses ?? []} /></td>
        <td className={`${shade} rounded-tr-2xl py-3 pr-2 text-right sm:pr-3 tabular-nums lg:rounded-none`}>
          <span className="font-bold sm:text-lg">{formatPrice(quote?.lastPrice, quote?.currency)}</span>
          <div className="lg:hidden"><PriceChange percent={todayPercent} /></div>
        </td>
        <td className={`${shade} hidden px-3 text-right lg:table-cell`}><PriceChange percent={todayPercent} /></td>
        <td className={`${shade} hidden px-3 text-right tabular-nums xl:table-cell`}>
          {entryPrice}
          <p className="whitespace-nowrap text-muted">{formatDate(entry.date_added)}</p>
        </td>
        <td className={`${shade} hidden px-3 text-right lg:table-cell`}><PriceChange percent={entry.changePct} /></td>
        <td className={`${shade} hidden rounded-r-2xl pr-2 lg:table-cell`}>{actions}</td>
      </tr>

      <tr className="lg:hidden">
        <td colSpan={3} className={`${shade} rounded-b-2xl px-2 pb-3 sm:px-3`}>
          <div className="flex flex-wrap items-center justify-between gap-y-2">
            <span className="text-muted"><PriceChange percent={entry.changePct} plain /> since {formatDate(entry.date_added)}</span>
            {actions}
          </div>
        </td>
      </tr>

      {(panel || error) && (
        <tr>
          <td colSpan={8} className="py-3">
            {error && <p role="alert" className="mb-2 pl-3 text-down">{error}</p>}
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
