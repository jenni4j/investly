import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { fetchQuotes, type Quote } from "../lib/quotes";
import { addToWatchlist } from "../lib/watchlist";
import { percentChange } from "../lib/utils";

interface WatchlistRow {
  id: number;
  ticker: string;
  name: string | null;
  price_at_entry: number;
  date_added: string;
  notes: string | null;
}

export interface WatchlistEntry extends WatchlistRow {
  quote: Quote | null;
  /** Percent change since the stock was added; null when unknown. */
  changePct: number | null;
}

export function useWatchlist() {
  const [entries, setEntries] = useState<WatchlistEntry[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pricesFailed, setPricesFailed] = useState(false);
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    const isStale = () => request !== latestRequest.current;

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;

      const { data, error } = await supabase
        .from("watchlist")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("date_added", { ascending: false });
      if (error) throw error;
      const rows = data as WatchlistRow[];

      // The list is still useful without prices, so a price failure isn't fatal.
      let quotes: Quote[] = [];
      let failed = false;
      try {
        quotes = await fetchQuotes(rows.map((row) => row.ticker));
      } catch (err) {
        console.error(err);
        failed = true;
      }
      if (isStale()) return;

      const byTicker = new Map(quotes.map((quote) => [quote.ticker, quote]));
      setEntries(
        rows.map((row) => {
          const quote = byTicker.get(row.ticker) ?? null;
          return { ...row, quote, changePct: percentChange(row.price_at_entry, quote?.lastPrice) };
        })
      );
      setPricesFailed(failed);
      setStatus("ready");
    } catch (err) {
      console.error(err);
      if (!isStale()) setStatus("error");
    }
  }, []);

  useEffect(() => {
    void reload();

    const channel = supabase
      .channel("watchlist-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "watchlist" }, () => void reload())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [reload]);

  const retry = () => {
    setStatus("loading");
    void reload();
  };

  const add = async (stock: { symbol: string; name: string }) => {
    const result = await addToWatchlist(stock);
    if (result === "added") await reload();
    return result;
  };

  const remove = async (id: number) => {
    const { error } = await supabase.from("watchlist").delete().eq("id", id);
    if (error) throw error;
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
  };

  const saveNote = async (id: number, text: string) => {
    const notes = text.trim() || null;
    const { error } = await supabase.from("watchlist").update({ notes }).eq("id", id);
    if (error) throw error;
    setEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, notes } : entry)));
  };

  return { entries, status, pricesFailed, retry, add, remove, saveNote };
}
