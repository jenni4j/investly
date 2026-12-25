import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, ChevronUp, ChevronDown, StickyNote } from "lucide-react";
import StockSearch from "../components/StockSearch";
import { useWatchlist, type WatchlistEntry } from "../hooks/useWatchlist";
import { formatPercent, formatPrice } from "../lib/utils";
import MomentumBadge from "../components/MomentumBadge";

export default function Watchlist() {
  const navigate = useNavigate();
  const { entries, status, pricesFailed, retry, add, remove, saveNote: storeNote } = useWatchlist();
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editingNoteId !== null) {
      textareaRef.current?.focus();
    }
  }, [editingNoteId]);

  const addStock = async (stock: { symbol: string; name: string }) => {
    setMessage("");
    try {
      const result = await add(stock);
      if (result === "duplicate") setMessage(`${stock.symbol} is already on your watchlist.`);
      else if (result === "no-price") setMessage(`We couldn't find a price for ${stock.symbol}, so it wasn't added.`);
      else setAdding(false);
    } catch (err) {
      console.error(err);
      setMessage(`We couldn't add ${stock.symbol}. Please try again.`);
    }
  };

  const deleteEntry = async (id: number) => {
    if (!confirm("Remove from watchlist?")) return;
    setMessage("");
    try {
      await remove(id);
      if (editingNoteId === id) setEditingNoteId(null);
    } catch (err) {
      console.error(err);
      setMessage("We couldn't remove that stock. Please try again.");
    }
  };

  const openNote = (e: WatchlistEntry) => {
    if (editingNoteId === e.id) {
      setEditingNoteId(null);
      return;
    }
    setDraftNote(e.notes ?? "");
    setEditingNoteId(e.id);
  };

  const saveNote = async (id: number) => {
    setMessage("");
    try {
      await storeNote(id, draftNote);
      setEditingNoteId(null);
    } catch (err) {
      console.error(err);
      setMessage("We couldn't save your note. Please try again.");
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto mt-10 pb-16 px-4">
      <div className="flex items-center mb-6">
        <h1 className="text-3xl font-bold">My Watchlist</h1>
      </div>

      {status === "loading" && <p className="text-gray-500">Loading watchlist...</p>}

      {status === "error" && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          We couldn't load your watchlist.{" "}
          <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      {pricesFailed && status === "ready" && (
        <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
          Prices aren't available right now.{" "}
          <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      {message && <p role="alert" className="mb-4 text-red-700">{message}</p>}

      {status === "ready" && (
        <div className="rounded-xl border border-gray-200 shadow-sm">
          {entries.length === 0 && !adding && (
            <p className="text-gray-500 py-10 text-center text-sm">
              Your watchlist is empty. Add a stock to get started.
            </p>
          )}

          {entries.length > 0 && (
            <div className="overflow-x-auto rounded-t-xl">
            <table className="w-full table-auto text-sm">
              <thead className="bg-[#e9ecf1] text-xs uppercase tracking-wider font-bold border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left">Ticker</th>
                  <th className="px-4 py-3 text-left whitespace-nowrap">Industry</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Entry Price</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Current Price</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap cursor-pointer" onClick={() => setSortDesc((d) => !d)}>
                    <div className="flex items-center justify-end gap-1">
                      Change %
                      {sortDesc ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Date Added</th>
                  <th className="px-4 py-3 text-left whitespace-nowrap">Momentum</th>
                  <th className="px-4 py-3 text-left">Currency</th>
                  <th
                    className="sticky right-0 z-[1] w-[88px] min-w-[88px] bg-[#e9ecf1] px-4 py-3"
                    aria-label="Actions"
                  ></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...entries]
                  .sort((a, b) => {
                    if (a.changePct === null) return 1;
                    if (b.changePct === null) return -1;
                    return sortDesc ? b.changePct - a.changePct : a.changePct - b.changePct;
                  })
                  .flatMap((e) => {
                    const isEditing = editingNoteId === e.id;
                    const hasNote = !!e.notes;
                    return [
                      <tr key={e.id} className="group/row bg-white hover:bg-gray-50 transition-colors">
                        <td
                          className="px-4 py-3 font-semibold whitespace-nowrap relative group/ticker cursor-pointer hover:text-blue-600 transition-colors"
                          onClick={() => navigate(`/charts/${e.ticker}`, { state: { name: e.name ?? e.ticker } })}
                        >
                          {e.ticker}
                          {e.name && (
                            <div className="absolute left-0 bottom-full mb-1 px-2 py-1 text-xs bg-gray-800 text-white rounded shadow-lg z-10 whitespace-nowrap hidden group-hover/ticker:block pointer-events-none">
                              {e.name}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-left text-xs text-gray-500 whitespace-nowrap">
                          {e.quote?.industry ?? "Unknown"}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-gray-500">
                          {formatPrice(e.price_at_entry, e.quote?.currency)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-gray-700">
                          {formatPrice(e.quote?.lastPrice, e.quote?.currency)}
                        </td>
                        <td className={`px-4 py-3 text-right tabular-nums whitespace-nowrap ${
                          e.changePct === null ? "text-gray-400" : e.changePct >= 0 ? "text-green-600" : "text-red-600"
                        }`}>
                          {formatPercent(e.changePct)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-gray-500">
                          {e.date_added}
                        </td>
                        <td className="px-4 py-3">
                          <MomentumBadge momentum={e.quote?.momentum} />
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400 font-semibold">{e.quote?.currency ?? "—"}</td>
                        <td className="sticky right-0 z-[1] w-[88px] min-w-[88px] bg-white px-4 py-3 group-hover/row:bg-gray-50 transition-colors">
                          <div className="flex shrink-0 justify-center items-center gap-2 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              onClick={() => openNote(e)}
                              className={`flex h-6 w-6 shrink-0 items-center justify-center cursor-pointer transition hover:scale-110 relative ${
                                isEditing ? "text-blue-500" : hasNote ? "text-blue-400" : "text-gray-400 hover:text-blue-400"
                              }`}
                              title={hasNote ? "Edit note" : "Add note"}
                              aria-label={`${hasNote ? "Edit" : "Add"} note for ${e.ticker}`}
                            >
                              <StickyNote className="w-4 h-4" />
                              {hasNote && !isEditing && (
                                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-blue-400" />
                              )}
                            </button>
                            <button
                              onClick={() => deleteEntry(e.id)}
                              className="flex h-6 w-6 shrink-0 items-center justify-center cursor-pointer text-gray-400 hover:text-red-500 hover:scale-110 transition"
                              title="Remove from watchlist"
                              aria-label={`Remove ${e.ticker} from watchlist`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>,
                      isEditing && (
                        <tr key={`note-${e.id}`} className="bg-blue-50 border-t-0">
                          <td colSpan={9} className="px-4 pb-3 pt-2">
                            <textarea
                              ref={textareaRef}
                              value={draftNote}
                              onChange={(ev) => setDraftNote(ev.target.value)}
                              onKeyDown={(ev) => {
                                if (ev.key === "Escape") setEditingNoteId(null);
                                if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) saveNote(e.id);
                              }}
                              placeholder="Add a note for this stock..."
                              rows={2}
                              className="w-full text-sm text-gray-700 bg-white border border-blue-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
                            />
                            <div className="flex gap-2 mt-1.5 justify-end">
                              <button
                                onClick={() => setEditingNoteId(null)}
                                className="text-xs text-gray-400 hover:text-gray-600 transition"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => saveNote(e.id)}
                                className="text-xs bg-blue-500 text-white px-3 py-1 rounded-md hover:bg-blue-600 transition"
                              >
                                Save
                              </button>
                            </div>
                          </td>
                        </tr>
                      ),
                    ].filter(Boolean);
                  })}
              </tbody>
            </table>
            </div>
          )}

          {/* Card footer — add entry */}
          <div className="relative z-10 rounded-b-xl border-t border-gray-200 px-4 py-3 bg-gray-50 flex flex-col items-center gap-3">
            {!adding && (
              <button
                onClick={() => setAdding(true)}
                className="text-xs text-gray-400 hover:text-gray-600 transition"
              >
                + Add
              </button>
            )}
            {adding && (
              <div className="flex items-center gap-3">
                <div className="w-72">
                  <StockSearch onSelect={addStock} />
                </div>
                <button
                  onClick={() => setAdding(false)}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
