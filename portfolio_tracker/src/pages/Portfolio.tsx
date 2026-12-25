import { useCallback, useEffect, useState } from "react";
import PortfolioTable from "../components/PortfolioTable";
import type { Stock } from "../types/Stock";
import { supabase } from "../lib/supabaseClient";
import { fetchQuotes, type Quote } from "../lib/quotes";
import { percentChange } from "../lib/utils";

interface Portfolio {
  id: number;
  name: string;
  stocks?: Stock[];
}

export default function Portfolio() {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const fetchPortfolios = useCallback(async () => {
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;

      const { data: portfolioData, error: portfolioError } = await supabase
        .from("portfolios")
        .select("id, name")
        .eq("user_id", userData.user.id);
      if (portfolioError) throw portfolioError;

      const { data: allStocks, error: stocksError } = await supabase
        .from("stocks")
        .select("*")
        .in("portfolio_id", portfolioData.map((p) => p.id));
      if (stocksError) throw stocksError;

      const quotes = await fetchQuotes(allStocks.map((s) => s.ticker)).catch((err): Quote[] => {
        console.error(err);
        return [];
      });
      const quoteMap = new Map(quotes.map((quote) => [quote.ticker, quote]));

      const enrichedStocks = allStocks.map((s) => {
        const quote = quoteMap.get(s.ticker);
        const lastPrice = quote?.lastPrice ?? null;
        const shares = s.shares ?? 0;
        return {
          ...s,
          name: quote?.name ?? "",
          description: "",
          industry: quote?.industry ?? "Unknown",
          lastPrice,
          initialPrice: s.initial_price,
          currency: quote?.currency ?? "USD",
          momentum: quote?.momentum ?? null,
          value: lastPrice === null ? null : shares * lastPrice,
          pnl: lastPrice === null ? null : (lastPrice - (s.initial_price ?? 0)) * shares,
          returnPct: percentChange(s.initial_price, lastPrice),
        };
      });

      setPortfolios(
        portfolioData.map((p) => ({ ...p, stocks: enrichedStocks.filter((s) => s.portfolio_id === p.id) }))
      );
      setFailed(false);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPortfolios();

    const channel = supabase
      .channel("stocks-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "stocks" }, () => void fetchPortfolios())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchPortfolios]);

  const deletePortfolio = async (id: number) => {
    if (!confirm("Delete this portfolio and all its stocks?")) return;
    await supabase.from("stocks").delete().eq("portfolio_id", id);
    await supabase.from("portfolios").delete().eq("id", id);
    fetchPortfolios();
  };

  const createPortfolio = async () => {
    const name = prompt("Enter a name for your new portfolio:");
    if (!name) return;

    const user = await supabase.auth.getUser();
    const userId = user.data.user?.id;
    if (!userId) return;

    const { data, error } = await supabase
      .from("portfolios")
      .insert([{ name, user_id: userId }])
      .select()
      .single();

    if (error) return console.error(error);

    setPortfolios((prev) => [...prev, data]);
  };

  return (
    <div className="w-full max-w-7xl mx-auto mt-10 pb-16 px-4">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">My Portfolios</h1>
        <button
          onClick={createPortfolio}
          className="px-3 py-2 text-sm font-semibold border border-gray-300 rounded-md bg-white shadow-sm hover:bg-[#eef4ff]"
        >
          + New Portfolio
        </button>
      </div>

      {loading && <p>Loading portfolios...</p>}
      {failed && <p role="alert" className="text-red-700">We couldn't load your portfolios. Please refresh the page to try again.</p>}

      {portfolios.map((p) => (
        <PortfolioTable
          key={p.id}
          portfolio={p}
          refresh={fetchPortfolios}
          onDelete={() => deletePortfolio(p.id)}
        />
      ))}
    </div>
  );
}
