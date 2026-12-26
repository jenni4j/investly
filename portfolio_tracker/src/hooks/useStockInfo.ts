import { useEffect, useState } from "react";
import { BASE_URL } from "../lib/api";
import type { NewsItem } from "../lib/utils";

export type Period = "1d" | "1m" | "6m" | "1y" | "5y";

export interface DataPoint {
  date: string;
  close: number;
}

export interface Metrics {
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

/** null on any failure: each section of a stock's page has its own empty state. */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE_URL}${path}`);
    return res.ok ? ((await res.json()) as T) : null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Loads a path, never showing one stock's data while another's is on its way. */
function useJson<T>(path: string | null) {
  const [result, setResult] = useState<{ path: string; data: T | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    void getJson<T>(path).then((data) => { if (!cancelled) setResult({ path, data }); });
    return () => { cancelled = true; };
  }, [path]);

  const loading = result?.path !== path;
  return { data: loading ? null : result?.data ?? null, loading };
}

export function usePriceHistory(symbol: string | undefined, period: Period) {
  const { data, loading } = useJson<DataPoint[]>(symbol ? `/api/history?ticker=${encodeURIComponent(symbol)}&period=${period}` : null);
  return { history: data ?? [], loading };
}

export function useCompanyInfo(symbol: string | undefined) {
  const ticker = symbol && encodeURIComponent(symbol);
  const metrics = useJson<Metrics>(ticker ? `/api/metrics?ticker=${ticker}` : null);
  const news = useJson<NewsItem[]>(ticker ? `/api/news?tickers=${ticker}&limit=5` : null);
  return { metrics: metrics.data, metricsLoading: metrics.loading, news: news.data ?? [], newsLoading: news.loading };
}
