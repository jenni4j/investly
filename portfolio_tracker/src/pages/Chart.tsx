import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import StockSearch from "../components/StockSearch";
import TickerTag from "../components/TickerTag";
import PriceChange from "../components/PriceChange";
import { FEATURES } from "../config/features";
import { BASE_URL } from "../lib/api";
import { fetchQuotes, type Quote } from "../lib/quotes";
import { addToWatchlist, type AddResult } from "../lib/watchlist";
import { formatDate, formatPrice, percentChange, timeAgo, type NewsItem } from "../lib/utils";

type Period = "1d" | "1m" | "6m" | "1y" | "5y";

interface DataPoint {
  date: string;
  close: number;
}

interface Metrics {
  description: string | null;
  marketCap: number | null;
  trailingPE: number | null;
  forwardPE: number | null;
  priceToBook: number | null;
  evToEbitda: number | null;
  eps: number | null;
  dividendYield: number | null;
  beta: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  avgVolume: number | null;
  shortRatio: number | null;
  revenue: number | null;
  profitMargin: number | null;
  returnOnEquity: number | null;
  debtToEquity: number | null;
}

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

/** null on any failure: each section of this page has its own empty state. */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE_URL}${path}`);
    return res.ok ? ((await res.json()) as T) : null;
  } catch (err) {
    console.error(err);
    return null;
  }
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
  const [history, setHistory] = useState<{ key: string; data: DataPoint[] } | null>(null);
  const [details, setDetails] = useState<{ key: string; metrics: Metrics | null } | null>(null);
  const [headlines, setHeadlines] = useState<{ key: string; items: NewsItem[] } | null>(null);
  const [quoteState, setQuoteState] = useState<{ key: string; quote: Quote | null } | null>(null);
  const [addState, setAddState] = useState<{ key: string; result: AddResult | "error" | "adding" } | null>(null);

  const historyKey = `${symbol}:${period}`;
  const chartData = history?.key === historyKey ? history.data : [];
  const loading = history?.key !== historyKey;
  const metrics = details?.key === symbol ? details?.metrics ?? null : null;
  const metricsLoading = details?.key !== symbol;
  const news = headlines?.key === symbol ? headlines?.items ?? [] : [];
  const newsLoading = headlines?.key !== symbol;
  const quote = quoteState?.key === symbol ? quoteState?.quote ?? null : null;
  const name = stockName ?? quote?.name ?? symbol ?? "";
  const currency = quote?.currency ?? "USD";
  const quoteLoading = quoteState?.key !== symbol;
  const change = describeChange(period, chartData, quote);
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
    getJson<DataPoint[]>(`/api/history?ticker=${encodeURIComponent(symbol)}&period=${period}`)
      .then((data) => { if (!cancelled) setHistory({ key: `${symbol}:${period}`, data: data ?? [] }); });
    return () => { cancelled = true; };
  }, [symbol, period]);

  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    const ticker = encodeURIComponent(symbol);
    fetchQuotes([symbol])
      .catch((err): Quote[] => { console.error(err); return []; })
      .then(([found]) => { if (!cancelled) setQuoteState({ key: symbol, quote: found ?? null }); });
    getJson<Metrics>(`/api/metrics?ticker=${ticker}`)
      .then((data) => { if (!cancelled) setDetails({ key: symbol, metrics: data }); });
    getJson<NewsItem[]>(`/api/news?tickers=${ticker}&limit=5`)
      .then((data) => { if (!cancelled) setHeadlines({ key: symbol, items: data ?? [] }); });
    return () => { cancelled = true; };
  }, [symbol]);

  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  const formatXAxisTick = (value: string): string => {
    if (period === "1d") return value; // already a time string
    const parts = value.split("-");
    const mon = MONTHS[parseInt(parts[1] ?? "1") - 1];
    const day = parseInt(parts[2] ?? "1");
    const yr = (parts[0] ?? "").slice(2);
    if (period === "1m" || period === "6m") return `${mon} ${day}`;
    return `${mon} '${yr}`;
  };

  const xAxisInterval = Math.max(1, Math.floor(chartData.length / 6));

  const minClose = chartData.length ? Math.min(...chartData.map((d) => d.close)) : 0;
  const maxClose = chartData.length ? Math.max(...chartData.map((d) => d.close)) : 0;
  const padding = (maxClose - minClose) * 0.1 || 1;
  const isUp = (change.percent ?? 0) >= 0; // so the line always matches the percentage above it
  const lineColour = isUp ? "var(--color-up)" : "var(--color-down)";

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
        <section className="card p-5">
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
          {quote?.lastPrice && <p className="mt-4 text-3xl font-semibold tabular-nums">{formatPrice(quote.lastPrice, currency)}</p>}
          <p>{loading || quoteLoading ? "\u00a0" : <PriceChange percent={change.percent} suffix={change.words} />}</p>
        </div>
        <div className="flex flex-col items-start gap-1">
          <button onClick={() => void handleAdd()} disabled={addResult === "adding"} className="btn-primary">Add to my watchlist</button>
          <p role="status" className="font-medium">{addResult ? ADD_LABELS[addResult] : ""}</p>
        </div>
      </div>

      <section className="card p-4" aria-label="Price chart">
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

        {loading && <p className="py-32 text-center">Loading the chart…</p>}
        {!loading && chartData.length === 0 && (
          <p className="py-32 text-center">There's no chart to show for this period. Try a different one.</p>
        )}
        {!loading && chartData.length > 0 && (
          <ResponsiveContainer width="100%" height={340}>
            <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="price-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={lineColour} stopOpacity={0.1} />
                  <stop offset="1" stopColor={lineColour} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 14, fill: "var(--color-muted)" }} tickLine={false} interval={xAxisInterval} tickFormatter={formatXAxisTick} />
              <YAxis
                domain={[minClose - padding, maxClose + padding]}
                tick={{ fontSize: 14, fill: "var(--color-muted)" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => formatPrice(v, currency)}
                width={84}
              />
              <Tooltip
                formatter={(value: number | undefined) => [formatPrice(value, currency), "Price"]}
                contentStyle={{ fontSize: 16, borderRadius: 8 }}
              />
              <Area type="monotone" dataKey="close" stroke={lineColour} fill="url(#price-fill)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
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

      {metrics?.description && (
        <section className="card mt-6 p-5">
          <h2 className="mb-2 text-xl font-semibold">About this company</h2>
          <p>{metrics.description}</p>
        </section>
      )}

      {(newsLoading || news.length > 0) && (
        <section className="card mt-6 p-5">
          <h2 className="mb-2 text-xl font-semibold">Recent news</h2>
          {newsLoading && <p>Loading news…</p>}
          <ul className="divide-y divide-line">
            {news.map((item) => (
              <li key={item.uuid} className="py-3">
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline hover:underline-offset-4">
                  {item.title}
                </a>
                <p className="mt-1 text-muted">{item.publisher} · {timeAgo(item.publishedAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
