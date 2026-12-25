import { supabase } from "./supabaseClient";
import { fetchQuotes } from "./quotes";
import { todayString } from "./utils";

export type AddResult = "added" | "duplicate" | "no-price";

/** Adds a stock at its current price. Throws if the network or database fails. */
export async function addToWatchlist(stock: { symbol: string; name: string }): Promise<AddResult> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const { data: existing, error: lookupError } = await supabase
    .from("watchlist")
    .select("id")
    .eq("user_id", userData.user.id)
    .eq("ticker", stock.symbol)
    .limit(1);
  if (lookupError) throw lookupError;
  if (existing.length) return "duplicate";

  const [quote] = await fetchQuotes([stock.symbol]);
  if (!quote || quote.lastPrice === null) return "no-price";

  const { error } = await supabase.from("watchlist").insert([
    {
      user_id: userData.user.id,
      ticker: stock.symbol,
      name: stock.name,
      price_at_entry: quote.lastPrice,
      date_added: todayString(),
    },
  ]);
  if (error) throw error;
  return "added";
}
