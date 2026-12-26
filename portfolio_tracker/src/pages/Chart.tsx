import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import StockSearch from "../components/StockSearch";
import TickerTag from "../components/TickerTag";
import CompanyInfo from "../components/CompanyInfo";
import PriceChange from "../components/PriceChange";
import PriceChart from "../components/PriceChart";
import { FEATURES } from "../config/features";
import { useCompanyInfo, usePriceHistory, type DataPoint, type Period } from "../hooks/useStockInfo";
import { fetchQuotes, type Quote } from "../lib/quotes";
import { addToWatchlist, type AddResult } from "../lib/watchlist";
import { formatDate, formatPrice, percentChange } from "../lib/utils";

const PERIODS: { label: string; value: Period; days: number; words: string }[] = [
  { label: "1 day", value: "1d", days: 1, words: "in the last trading day" },
  { label: "1 month", value: "1m", days: 30, words: "in the past month" },
  { label: "6 months", value: "6m", days: 182, words: "in the past 6 months" },
  { label: "1 year", value: "1y", days: 365, words: "in the past year" },
  { label: "5 years", value: "5y", days: 1826, words: "in the past 5 years" },
];

/** The change over the chosen period, and how to say it. */
function describeChange(period: Period, history: DataPoint[], quote: Quote | null) {
  const { days, words } = PERIODS.find((p) => p.value === period)!;
  // A day's change is measured from the previous close, which isn't on the day's own chart.
  if (period === "1d") {
    const change = quote?.regularMarketChangePercent ?? null;
    return { percent: change === null ? null : change * 100, words };
  }
  const percent = percentChange(history[0]?.close, quote?.lastPrice ?? history.at(-1)?.close);
  // A newer company may not have been trading for the whole period.
  const missingDays = history.length ? days - (Date.now() - Date.parse(history[0].date)) / 86_400_000 : 0;
  return { percent, words: missingDays > 45 ? `since ${formatDate(history[0].date)}` : words };
}

function fmtLarge(n: number | null): string {
  if (n == null) return "—";
  if (Math.abs(n) >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toLocaleString()}`;
}

function fmtPct(n: number | null): string {
  if (n == null) return "—";
  return `${(n * 100).toFixed(2)}%`;
}

function fmtNum(n: number | null, decimals = 2): string {
  if (n == null) return "—";
  return n.toFixed(decimals);
}

function fmtVol(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return n.toLocaleString();
}

const ADD_LABELS: Record<AddResult | "error" | "adding", string> = {
  adding: "Adding…",
  added: "Added to your watchlist",
  duplicate: "Already on your watchlist",
  "no-price": "No price found, so not added",
  error: "Couldn't add. Try again",
};

export default function Charts() {
  const { ticker: urlTicker } = useParams<{ ticker: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const stockName = (location.state as { name?: string } | null)?.name;
  const symbol = urlTicker?.toUpperCase();

  const [period, setPeriod] = useState<Period>("1y");
  // Each result remembers what it was loaded for, so old data is never shown for a new stock.
  const [quoteState, setQuoteState] = useState<{ key: string; quote: Quote | null } | null>(null);
  const [addState, setAddState] = useState<{ key: string; result: AddResult | "error" | "adding" } | null>(null);

  const { history, loading } = usePriceHistory(symbol, period);
  const { metrics, metricsLoading, news, newsLoading } = useCompanyInfo(symbol);
  const quote = quoteState?.key === symbol ? quoteState?.quote ?? null : null;
  const name = stockName ?? quote?.name ?? symbol ?? "";
  const currency = quote?.currency ?? "USD";
  const quoteLoading = quoteState?.key !== symbol;
  const change = describeChange(period, history, quote);
  const addResult = addState?.key === symbol ? addState?.result : undefined;

  const handleAdd = async () => {
    if (!symbol || addResult === "adding") return;
    const key = symbol;
    setAddState({ key, result: "adding" });
    try {
      setAddState({ key, result: await addToWatchlist({ symbol, name }) });
    } catch (err) {
      console.error(err);
      setAddState({ key, result: "error" });
    }
  };

  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    fetchQuotes([symbol])
      .catch((err): Quote[] => { console.error(err); return []; })
      .then(([found]) => { if (!cancelled) setQuoteState({ key: symbol, quote: found ?? null }); });
    return () => { cancelled = true; };
  }, [symbol]);

  const metricRows: { label: string; value: string }[][] = metrics
    ? [
        [
          { label: "Market Cap", value: fmtLarge(metrics.marketCap) },
          { label: "P/E (TTM)", value: fmtNum(metrics.trailingPE) },
          { label: "Forward P/E", value: fmtNum(metrics.forwardPE) },
          { label: "EPS (TTM)", value: metrics.eps != null ? `$${fmtNum(metrics.eps)}` : "—" },
        ],
        [
          { label: "Price / Book", value: fmtNum(metrics.priceToBook) },
          { label: "EV / EBITDA", value: fmtNum(metrics.evToEbitda) },
          { label: "Revenue (TTM)", value: fmtLarge(metrics.revenue) },
          { label: "Profit Margin", value: fmtPct(metrics.profitMargin) },
        ],
        [
          { label: "Return on Equity", value: fmtPct(metrics.returnOnEquity) },
          { label: "Debt / Equity", value: fmtNum(metrics.debtToEquity) },
          { label: "Dividend Yield", value: fmtPct(metrics.dividendYield) },
          { label: "Beta", value: fmtNum(metrics.beta) },
        ],
        [
          { label: "52-Week High", value: metrics.fiftyTwoWeekHigh != null ? `$${fmtNum(metrics.fiftyTwoWeekHigh)}` : "—" },
          { label: "52-Week Low", value: metrics.fiftyTwoWeekLow != null ? `$${fmtNum(metrics.fiftyTwoWeekLow)}` : "—" },
          { label: "Avg Volume", value: fmtVol(metrics.avgVolume) },
          { label: "Short Ratio", value: fmtNum(metrics.shortRatio) },
        ],
      ]
    : [];

  if (!symbol) {
    return (
      <main className="mx-auto max-w-7xl px-4 pt-10 pb-32 sm:px-6">
        <h1 className="mb-6 text-3xl font-bold tracking-tight">Charts</h1>
        <section className="max-w-xl">
          <h2 className="mb-2 text-lg font-semibold">Which stock would you like to see?</h2>
          <StockSearch onSelect={(r) => navigate(`/charts/${encodeURIComponent(r.symbol)}`, { state: { name: r.name } })} />
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 pb-32 sm:px-6">
      <Link to="/watchlist" className="mb-6 inline-flex min-h-11 items-center font-medium text-muted hover:text-ink">← Back to my watchlist</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-x-4 gap-y-3 text-2xl font-semibold tracking-tight">
            <TickerTag ticker={symbol} large />
            {name !== symbol && <span>{name}</span>}
          </h1>
          {quote?.lastPrice && <p className="mt-4 text-4xl font-semibold tracking-tight tabular-nums lg:text-5xl">{formatPrice(quote.lastPrice, currency)}</p>}
          <p className="mt-1.5 text-lg">{loading || quoteLoading ? "\u00a0" : <PriceChange percent={change.percent} suffix={change.words} />}</p>
        </div>
        <div className="flex flex-col items-start gap-1">
          <button onClick={() => void handleAdd()} disabled={addResult === "adding"} className="btn-primary">Add to my watchlist</button>
          <p role="status" className="font-medium">{addResult ? ADD_LABELS[addResult] : ""}</p>
        </div>
      </div>

      <section aria-label="Price chart">
        <div className="mb-4 flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              aria-pressed={period === p.value}
              className={period === p.value ? "btn-primary" : "btn bg-transparent"}
            >
              {p.label}
            </button>
          ))}
        </div>

        <PriceChart data={history} loading={loading} currency={currency} height={320} />
      </section>

      {FEATURES.keyMetrics && (
        <section className="card mt-6 overflow-hidden">
          <h2 className="border-b border-line px-5 py-4 text-xl font-semibold">Key Metrics</h2>
          {metricsLoading && <p className="px-5 py-4">Loading metrics…</p>}
          {metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4">
              {metricRows.flat().map((cell) => (
                <div key={cell.label} className="px-5 py-3">
                  <div className="text-muted">{cell.label}</div>
                  <div className="font-semibold">{cell.value}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <CompanyInfo description={metrics?.description} news={news} newsLoading={newsLoading} />
    </main>
  );
}
