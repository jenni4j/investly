export interface NewsItem {
  uuid: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: number;
  ticker: string;
}

export function timeAgo(unixSec: number): string {
  const diff = Math.floor(Date.now() / 1000 - unixSec);
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Yahoo quotes some exchanges in 1/100ths of the currency (e.g. London in pence).
const MINOR_UNITS: Record<string, string> = { GBp: "GBP", ZAc: "ZAR", ILA: "ILS" };

export function formatPrice(value: number | null | undefined, currency = "USD"): string {
  if (value == null) return "—";
  const major = MINOR_UNITS[currency];
  const amount = major ? value / 100 : value;
  const code = major ?? currency;
  try {
    return amount.toLocaleString("en-US", { style: "currency", currency: code });
  } catch {
    return `${amount.toFixed(2)} ${code}`;
  }
}

/** Percent change, or null when either price is unknown. */
export function percentChange(from: number | null | undefined, to: number | null | undefined): number | null {
  return from && to && from > 0 && to > 0 ? ((to - from) / from) * 100 : null;
}

export function formatPercent(value: number | null | undefined): string {
  return value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

/** "2026-11-02" → "Nov 2, 2026", without shifting the day across time zones. */
export function formatDate(isoDate: string): string {
  return new Date(`${isoDate.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** A timestamp in the reader's own time zone: "Dec 24, 5:12 PM". */
export function formatDateTime(timestamp: string): string {
  return new Date(timestamp).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** For chart labels: "Nov 27", or "Nov 2026" when long. Times such as "9:30 AM" are left as they are. */
export function formatChartDate(value: string, long = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", long ? { month: "short", year: "numeric" } : { month: "short", day: "numeric" });
}
