import { useState } from "react";
import { Link } from "react-router-dom";
import { StickyNote, Trash2 } from "lucide-react";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatDate, formatPrice } from "../lib/utils";
import NoteEditor from "./NoteEditor";
import PriceChange from "./PriceChange";
import Sparkline from "./Sparkline";

interface StockRowProps {
  entry: WatchlistEntry;
  onRemove: () => Promise<void>;
  onSaveNote: (text: string) => Promise<void>;
}

/** One stock: a table row, a second line of details on small screens, and an optional panel underneath. */
export default function StockRow({ entry, onRemove, onSaveNote }: StockRowProps) {
  const [panel, setPanel] = useState<"note" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  const { quote } = entry;
  const name = entry.name || entry.ticker;
  const today = quote?.regularMarketChangePercent ?? null;
  const todayPercent = today === null ? null : today * 100;
  const entryPrice = entry.price_at_entry > 0 ? formatPrice(entry.price_at_entry, quote?.currency) : "—";

  const remove = async () => {
    if (!confirm(`Remove ${name} from your watchlist?`)) return;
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
    <div className="flex items-center gap-1 lg:justify-end">
      <button
        className="btn-icon"
        onClick={() => setPanel(panel === "note" ? null : "note")}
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
        <td className="hidden px-4 lg:table-cell"><Sparkline values={quote?.recentCloses ?? []} /></td>
        <td className="py-4 text-right tabular-nums lg:px-4">
          <span className="font-semibold">{formatPrice(quote?.lastPrice, quote?.currency)}</span>
          <div className="lg:hidden"><PriceChange percent={todayPercent} /></div>
        </td>
        <td className="hidden px-4 text-right lg:table-cell"><PriceChange percent={todayPercent} /></td>
        <td className="hidden px-4 text-right tabular-nums lg:table-cell">
          {entryPrice}
          <p className="whitespace-nowrap text-muted">{formatDate(entry.date_added)}</p>
        </td>
        <td className="hidden px-4 text-right lg:table-cell"><PriceChange percent={entry.changePct} /></td>
        <td className="hidden pr-2 lg:table-cell">{actions}</td>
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
