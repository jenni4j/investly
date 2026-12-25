import { useState } from "react";
import { Link } from "react-router-dom";
import { StickyNote, Trash2 } from "lucide-react";
import type { WatchlistEntry } from "../hooks/useWatchlist";
import { formatDate, formatPrice } from "../lib/utils";
import NoteEditor from "./NoteEditor";
import PriceChange from "./PriceChange";
import Sparkline from "./Sparkline";
import TickerTag from "./TickerTag";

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
  // Without live data we do not know the currency, so show nothing rather than guess.
  const entryPrice = quote?.lastPrice && entry.price_at_entry > 0 ? formatPrice(entry.price_at_entry, quote.currency) : "—";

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
      <div className="group/note relative">
        <button
          className="btn-icon"
          onClick={() => setPanel(panel === "note" ? null : "note")}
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
        <td className={`${shade} hidden px-3 py-3 lg:table-cell`}><Sparkline values={quote?.recentCloses ?? []} /></td>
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
